/**
 * 週期子序列圖（cycle plot）計算
 *
 * 把時間序列依「週期內的位置」分組（一月～十二月、週一～週日、0～23 時），
 * 每組畫成一小段折線（跨年 / 跨週的變化）與一條平均線：
 * 同時看出季節性（哪個月平均最高）與各月自己的趨勢（三月逐年變差）。
 */
import { maxOf, minOf } from './extent'

export interface CyclePoint {
  /** 週期序（例如年份、第幾週） */
  order: string
  value: number
  datum: Record<string, unknown>
}

export interface CyclePanel {
  index: number
  /** 週期內的位置（例如月份） */
  key: string
  points: CyclePoint[]
  mean: number | null
  min: number | null
  max: number | null
  /** 最後一個點減第一個點；少於兩點時為 null */
  change: number | null
}

export interface CycleOptions {
  /** 週期內位置欄位（月份、星期） */
  cycleField: string
  /** 週期序欄位（年份、週次） */
  orderField: string
  valueField: string
  /** 週期內位置的順序；不給時依出現順序 */
  cycleOrder?: readonly string[]
  /** 週期序的順序；不給時依出現順序 */
  orders?: readonly string[]
}

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : NaN
}

/** 資料裡的週期序（依出現順序，或依 options.orders） */
export function cycleOrders(data: readonly Record<string, unknown>[], opts: CycleOptions): string[] {
  if (opts.orders?.length) return [...opts.orders]
  const seen = new Set<string>()
  for (const d of data) if (d[opts.orderField] !== undefined && d[opts.orderField] !== null) seen.add(String(d[opts.orderField]))
  return [...seen]
}

/** 分組：每個週期內位置一個面板，點依週期序排列；非數字的值略過 */
export function cyclePanels(data: readonly Record<string, unknown>[], opts: CycleOptions): CyclePanel[] {
  const orders = cycleOrders(data, opts)
  const rank = new Map(orders.map((o, i) => [o, i]))
  const byKey = new Map<string, CyclePoint[]>()
  for (const d of data) {
    const c = d[opts.cycleField]
    const o = d[opts.orderField]
    const v = num(d[opts.valueField])
    if (c === undefined || c === null || o === undefined || o === null || !Number.isFinite(v)) continue
    const order = String(o)
    if (!rank.has(order)) continue
    const key = String(c)
    const list = byKey.get(key) ?? []
    list.push({ order, value: v, datum: d })
    byKey.set(key, list)
  }
  const keys = opts.cycleOrder?.length ? opts.cycleOrder.map(String) : [...byKey.keys()]
  return keys.map((key, index) => {
    const points = (byKey.get(key) ?? []).sort((a, b) => (rank.get(a.order) ?? 0) - (rank.get(b.order) ?? 0))
    const vals = points.map((p) => p.value)
    const mean = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null
    return {
      index,
      key,
      points,
      mean,
      min: vals.length ? minOf(vals) : null,
      max: vals.length ? maxOf(vals) : null,
      change: points.length >= 2 ? points[points.length - 1].value - points[0].value : null,
    }
  })
}

/** 數值軸範圍（含參考值）；全部相同時上下各留一點 */
export function cycleDomain(panels: readonly CyclePanel[], extra: ReadonlyArray<number | null | undefined> = []): [number, number] {
  const vals = panels.flatMap((p) => p.points.map((x) => x.value)).concat(extra.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)))
  if (!vals.length) return [0, 1]
  const lo = minOf(vals)
  const hi = maxOf(vals)
  if (lo === hi) return lo === 0 ? [0, 1] : [lo - Math.abs(lo) * 0.1, hi + Math.abs(hi) * 0.1]
  const pad = (hi - lo) * 0.06
  return [lo - pad, hi + pad]
}

/** 平均最高、最低的面板 */
export function cycleExtremes(panels: readonly CyclePanel[]): { high: CyclePanel | null; low: CyclePanel | null } {
  let high: CyclePanel | null = null
  let low: CyclePanel | null = null
  for (const p of panels) {
    if (p.mean === null) continue
    if (!high || p.mean > (high.mean as number)) high = p
    if (!low || p.mean < (low.mean as number)) low = p
  }
  return { high, low }
}

export type CycleMove = 'prev' | 'next' | 'prevPanel' | 'nextPanel' | 'first' | 'last'

/**
 * 鍵盤移動
 * - prev / next（← →）：依序走過每個點，走到面板邊緣就進入相鄰面板
 * - prevPanel / nextPanel（↑ ↓）：跳到相鄰面板的同一個週期序（沒有就停最後一點）
 * - first / last：第一個 / 最後一個點
 * @returns { p, i }：面板位置與點位置
 */
export function cycleStep(panels: readonly CyclePanel[], p: number, i: number, move: CycleMove): { p: number; i: number } {
  const flat: Array<{ p: number; i: number }> = []
  panels.forEach((panel, pi) => panel.points.forEach((_, ii) => flat.push({ p: pi, i: ii })))
  if (!flat.length) return { p: 0, i: 0 }
  const at = Math.max(0, flat.findIndex((x) => x.p === p && x.i === i))
  if (move === 'first') return flat[0]
  if (move === 'last') return flat[flat.length - 1]
  if (move === 'prev') return flat[Math.max(0, at - 1)]
  if (move === 'next') return flat[Math.min(flat.length - 1, at + 1)]
  const step = move === 'prevPanel' ? -1 : 1
  const order = panels[p]?.points[i]?.order
  for (let k = p + step; k >= 0 && k < panels.length; k += step) {
    const pts = panels[k].points
    if (!pts.length) continue
    const j = pts.findIndex((x) => x.order === order)
    return { p: k, i: j >= 0 ? j : pts.length - 1 }
  }
  return { p, i }
}

export interface CycleTrend {
  key: string
  /** 每一期平均增加多少（最小平方法） */
  slope: number
  /** 第一期、最後一期（全部期別的頭尾）對應的趨勢值 */
  start: number
  end: number
}

/** 每組的直線趨勢；橫軸是期別的順序，缺的期不算；少於兩點的組略過 */
export function cycleTrends(panels: readonly CyclePanel[], orders: readonly string[]): CycleTrend[] {
  const rank = new Map(orders.map((o, i) => [o, i]))
  return panels.flatMap((p) => {
    const pts = p.points.map((q) => ({ x: rank.get(q.order) ?? 0, y: q.value }))
    const n = pts.length
    const mx = pts.reduce((s, q) => s + q.x, 0) / n
    const my = pts.reduce((s, q) => s + q.y, 0) / n
    const sxx = pts.reduce((s, q) => s + (q.x - mx) ** 2, 0)
    if (n < 2 || !(sxx > 0)) return []
    const slope = pts.reduce((s, q) => s + (q.x - mx) * (q.y - my), 0) / sxx
    return [{ key: p.key, slope, start: my - slope * mx, end: my + slope * (orders.length - 1 - mx) }]
  })
}

/**
 * 季節指數：該組平均 ÷ 各組平均的平均 × 100（100 是一般水準）
 * 平均不是正數時沒有意義，回傳 null；沒有資料的組也是 null
 */
export function cycleIndexes(panels: readonly CyclePanel[]): Array<number | null> {
  const means = panels.flatMap((p) => (p.mean === null ? [] : [p.mean]))
  const base = means.reduce((s, v) => s + v, 0) / means.length
  return panels.map((p) => (p.mean === null || !(base > 0) ? null : (p.mean / base) * 100))
}

export interface CycleDiff {
  key: string
  from: number
  to: number
  diff: number
}

export interface CycleComparison {
  /** 兩期都有值的組，照原本的順序 */
  items: CycleDiff[]
  /** 每組平均變化 */
  mean: number
  up: number
  down: number
  /** 變化最大的組 */
  largest: CycleDiff
}

/** 兩期之間各組的變化；沒有任何一組兩期都有值時為 null */
export function cycleCompare(panels: readonly CyclePanel[], from: string, to: string): CycleComparison | null {
  const items = panels.flatMap((p) => {
    const a = p.points.find((q) => q.order === from)
    const b = p.points.find((q) => q.order === to)
    return a && b ? [{ key: p.key, from: a.value, to: b.value, diff: b.value - a.value }] : []
  })
  if (!items.length || from === to) return null
  return {
    items,
    mean: items.reduce((s, i) => s + i.diff, 0) / items.length,
    up: items.filter((i) => i.diff > 0).length,
    down: items.filter((i) => i.diff < 0).length,
    largest: items.reduce((a, i) => (Math.abs(i.diff) > Math.abs(a.diff) ? i : a)),
  }
}
