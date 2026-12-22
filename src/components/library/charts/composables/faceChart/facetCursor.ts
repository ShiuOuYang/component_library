/**
 * FacetedChart 的共用 X 軸、同步讀數與事件前後比較
 *
 * 每個分面的圖層先整理成「可以讀數的系列」（facetSeries），之後的讀數、摘要、前後比較都從這裡取值。
 * X 一律用鍵表示：連續軸為數值（時間是毫秒），類別軸為類別文字。
 */
import { padDomainForBars } from '../useChartScales'
import { autoYDomain, layerData, toNumber } from '../../utils/layerExtent'
import { nearestIndex } from '../../utils/timeSeries'
import { zhTW, type ChptLocale } from '../../../shared/locale'
import type { ChartDatum, ChartLayer, ContinuousScaleType, XDomain, XScaleType, YDomain } from '../../types/chart.types'
import { layerLabel, layerPaints, resolveSeriesColor, type FacetStat } from './facetHelpers'
import { unionDomain } from './useFacetLayout'

/** 連續軸為數值（時間是毫秒），類別軸為類別 */
export type FacetXKey = number | string

/** 分面裡一條可以讀數的系列；堆疊長條每一段各一條 */
export interface FacetSeries {
  label: string
  color: string
  type: ChartLayer['type']
  side: 'left' | 'right'
  /** 這條系列來自哪個圖層 */
  layer: ChartLayer
  /** 堆疊長條的段名 */
  seriesKey?: string
  /** 連續軸由小到大；類別軸依資料順序 */
  xs: FacetXKey[]
  /** 沒有值時為 NaN */
  ys: number[]
  /** 每一點的原始資料（順序與 xs 相同） */
  rows: ChartDatum[]
}

// ===== X 範圍 =====

/**
 * 一個分面自己的 X 範圍
 * @description 和 DualAxisComboChart 自己推算的方式一致：類別依出現順序、連續軸有長條時兩端各多半個點距
 */
export function facetXDomain(layers: ChartLayer[] | undefined, xScaleType: XScaleType = 'time'): XDomain | null {
  const list = (layers ?? []).filter((l) => l.data)
  const xValue = list[0]?.xValue
  if (!xValue) return null
  if (xScaleType === 'band') {
    const seen = new Set<string>()
    for (const l of list) for (const d of layerData(l)) seen.add(String(xValue(d)))
    return seen.size ? [...seen] : null
  }
  let lo = Infinity
  let hi = -Infinity
  for (const l of list) {
    for (const d of layerData(l)) {
      const v = Number(xValue(d))
      if (!Number.isFinite(v)) continue
      if (v < lo) lo = v
      if (v > hi) hi = v
    }
  }
  if (lo > hi) return null
  const padded = padDomainForBars<number, never>([lo, hi], list as never)
  return xScaleType === 'time' ? [new Date(padded[0]), new Date(padded[1])] : padded
}

/** 兩個 X 範圍是不是同一個（日期比時間、類別比內容） */
function sameDomain(a: XDomain, b: XDomain): boolean {
  const key = (v: unknown) => (typeof v === 'string' ? v : Number(v))
  return a.length === b.length && a.every((v, i) => key(v) === key(b[i]))
}

/**
 * 所有分面共用的 X 範圍（聯集）
 * @returns 每個分面推算出來都一樣時為 null，交給各圖自己算
 */
export function sharedXDomain(groups: (ChartLayer[] | undefined)[], xScaleType: XScaleType = 'time'): XDomain | null {
  const own = groups.map((g) => facetXDomain(g, xScaleType)).filter((d): d is XDomain => d !== null)
  if (own.length < 2 || own.every((d) => sameDomain(d, own[0]))) return null
  return unionDomain(own) ?? null
}

/** 某個 X 在不在範圍內 */
export function inXDomain(x: FacetXKey, domain: XDomain | null): boolean {
  if (!domain) return true
  if (typeof x === 'string') return (domain as string[]).includes(x)
  const [a, b] = [Number(domain[0]), Number(domain[1])]
  return x >= Math.min(a, b) && x <= Math.max(a, b)
}

/**
 * 縮放後一側 Y 軸的範圍
 * @description 和被框選的那張圖自己重算的方式一致，其他分面才會一起調整
 * @returns 範圍內沒有資料時為 null（維持全覽的 Y 範圍）
 */
export function zoomedYDomain(layers: ChartLayer[] | undefined, side: 'left' | 'right', domain: XDomain, xScaleType: XScaleType = 'time', yScaleType?: ContinuousScaleType): YDomain | null {
  const band = xScaleType === 'band'
  const inside = (layers ?? [])
    .filter((l) => (l.yAxis === 'right' ? 'right' : 'left') === side)
    .map((l) => {
      const { xValue } = l
      return xValue ? { ...l, data: layerData(l).filter((d) => inXDomain(band ? String(xValue(d)) : Number(xValue(d)), domain)) } : l
    })
  return autoYDomain(inside, yScaleType) ?? null
}

// ===== 讀數 =====

/** 一個分面的圖層 → 可以讀數的系列；tooltip: false 的圖層（例如只用來連線的線）不算 */
export function facetSeries(layers: ChartLayer[] | undefined, xScaleType: XScaleType = 'time', locale: ChptLocale = zhTW): FacetSeries[] {
  const band = xScaleType === 'band'
  const out: FacetSeries[] = []
  const paints = layerPaints(layers ?? [], locale)
  for (const [li, layer] of (layers ?? []).entries()) {
    const { xValue, yValue } = layer
    const stacked = layer.type === 'stacked-bar' && !!layer.stackKeys?.length
    if (layer.type === 'trigger-line' || layer.tooltip === false || !layer.data || !xValue || (!stacked && !yValue)) continue
    const data = layerData(layer)
    let points = data.map((d) => ({ x: band ? String(xValue(d)) : Number(xValue(d)), d }))
    if (!band) {
      points = points.filter((p) => Number.isFinite(p.x))
      const at = (i: number) => points[i].x as number
      if (points.some((_, i) => i > 0 && at(i) < at(i - 1))) points.sort((a, b) => (a.x as number) - (b.x as number))
    }
    const base = { type: layer.type, side: layer.yAxis === 'right' ? 'right' : 'left', layer, xs: points.map((p) => p.x), rows: points.map((p) => p.d) } as const
    if (stacked) {
      for (const [k, key] of layer.stackKeys!.entries()) {
        out.push({ ...base, label: key, seriesKey: key, color: resolveSeriesColor(layer.colorScale, key, k), ys: points.map((p) => toNumber(p.d[key])) })
      }
    } else {
      out.push({ ...base, label: layerLabel(layer, locale), color: paints[li], ys: points.map((p) => toNumber(yValue!(p.d))) })
    }
  }
  return out
}

/** 所有分面出現過的 X：連續軸由小到大、類別軸依範圍的順序 */
export function facetXKeys(groups: FacetSeries[][], domain: XDomain | null, xScaleType: XScaleType = 'time'): FacetXKey[] {
  const seen = new Set<FacetXKey>()
  // 類別軸最後才用範圍篩：每一筆都到範圍的陣列裡找，10 萬個類別要比對上百億次
  const band = xScaleType === 'band'
  for (const g of groups) for (const s of g) for (const x of s.xs) if (band || inXDomain(x, domain)) seen.add(x)
  if (!band) return ([...seen] as number[]).sort((a, b) => a - b)
  return domain ? (domain as string[]).filter((c) => seen.has(c)) : [...seen]
}

/** 相鄰兩點的平均間隔；少於兩點為 0 */
export function averageGap(xs: readonly FacetXKey[]): number {
  if (xs.length < 2 || typeof xs[0] === 'string') return 0
  return ((xs[xs.length - 1] as number) - (xs[0] as number)) / (xs.length - 1)
}

/**
 * 系列在某個 X 的那一點（在 xs 裡的位置）；沒有值時為 -1
 * @description 連續軸取最近的一點，超過平均間隔的一半就視為沒有值（缺了一天時不拿隔天的數字充數）；
 * 同一個 X 有好幾筆時取有值的那一筆
 */
export function facetIndexAt(series: FacetSeries, x: FacetXKey): number {
  const { xs, ys } = series
  let i = -1
  if (typeof x === 'string') i = xs.indexOf(x)
  else {
    i = nearestIndex(xs as number[], x)
    if (i >= 0 && Math.abs((xs[i] as number) - x) > averageGap(xs) / 2) i = -1
  }
  if (i < 0) return -1
  for (let j = i; j < xs.length && xs[j] === xs[i]; j++) if (Number.isFinite(ys[j])) return j
  for (let j = i - 1; j >= 0 && xs[j] === xs[i]; j--) if (Number.isFinite(ys[j])) return j
  return -1
}

/** 系列在某個 X 的值；沒有值時為 null（取法見 facetIndexAt） */
export function facetValueAt(series: FacetSeries, x: FacetXKey): number | null {
  const i = facetIndexAt(series, x)
  return i < 0 ? null : series.ys[i]
}

/** 小數位數（最多 4 位；浮點誤差不算） */
export function decimalsOf(v: number): number {
  if (!Number.isFinite(v)) return 0
  for (let d = 0; d < 4; d++) if (Math.abs(v - Number(v.toFixed(d))) <= 1e-9 * Math.max(1, Math.abs(v))) return d
  return 4
}

/** 平均值照資料的小數位數四捨五入；資料是整數而且平均不到 100 時多留一位 */
export function roundLike(value: number, samples: readonly number[]): number {
  const digits = samples.reduce((m, v) => Math.max(m, decimalsOf(v)), 0)
  return Number(value.toFixed(digits === 0 && Math.abs(value) < 100 ? 1 : digits))
}

/** 顯示範圍內的摘要；沒有值時為 null */
export function facetSeriesStat(series: FacetSeries, stat: FacetStat, domain: XDomain | null = null): number | null {
  const values = series.ys.filter((y, i) => Number.isFinite(y) && inXDomain(series.xs[i], domain))
  if (!values.length) return null
  if (stat === 'last') return values[values.length - 1]
  const total = values.reduce((a, v) => (stat === 'max' ? Math.max(a, v) : stat === 'min' ? Math.min(a, v) : a + v))
  return stat === 'mean' ? roundLike(total / values.length, values) : Number(total.toFixed(4))
}

// ===== 事件前後 =====

export interface FacetBeforeAfter {
  /** 事件前的平均；沒有資料時為 null */
  before: number | null
  /** 事件後的平均（包含事件當下那一點） */
  after: number | null
  diff: number | null
  /** 各用了幾點 */
  counts: [number, number]
  /** 用到的第一點與最後一點 */
  from: FacetXKey | null
  to: FacetXKey | null
}

/**
 * 事件前後的平均：前後各取最近的 size 點
 * @param others 其他事件的 X；取到前一個或後一個事件就停，不會把別的事件造成的變化算進來
 * @param order 類別軸的類別順序
 */
export function facetBeforeAfter(series: FacetSeries, at: FacetXKey, size = 5, others: readonly FacetXKey[] = [], order: readonly string[] = series.xs as string[]): FacetBeforeAfter {
  const rank = (x: FacetXKey) => (typeof x === 'string' ? order.indexOf(x) : x)
  const a = rank(at)
  let lo = -Infinity
  let hi = Infinity
  for (const o of others) {
    const r = rank(o)
    if (r < a && r > lo) lo = r
    if (r > a && r < hi) hi = r
  }
  const points = series.xs.map((x, i) => ({ x, y: series.ys[i], r: rank(x) })).filter((p) => Number.isFinite(p.y) && p.r >= lo && p.r < hi)
  const n = Math.max(1, Math.floor(size))
  const pre = points.filter((p) => p.r < a).slice(-n)
  const post = points.filter((p) => p.r >= a).slice(0, n)
  const samples = [...pre, ...post].map((p) => p.y)
  const mean = (l: typeof points) => (l.length ? roundLike(l.reduce((s, p) => s + p.y, 0) / l.length, samples) : null)
  const before = mean(pre)
  const after = mean(post)
  return {
    before,
    after,
    diff: before === null || after === null ? null : Number((after - before).toFixed(4)),
    counts: [pre.length, post.length],
    from: pre[0]?.x ?? null,
    to: post.length ? post[post.length - 1].x : null,
  }
}
