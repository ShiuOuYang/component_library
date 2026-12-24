/**
 * 時間序列圖的資料整理：x 統一換成數字（時間用毫秒）、多條線對齊到同一組 x、堆疊與百分比。
 */

export type TimeSeriesX = number | string | Date

export interface TimeSeriesPointInput {
  x: TimeSeriesX
  y: number | null | undefined
}

export interface TimeSeriesInput {
  name: string
  data: readonly TimeSeriesPointInput[]
  color?: string
}

export interface TimeSeriesPoint {
  x: number
  y: number | null
}

export interface TimeSeriesNormalized {
  name: string
  color?: string
  /** 依 x 排序；同一個 x 多筆時取最後一筆 */
  points: TimeSeriesPoint[]
  /** x → y 的查表 */
  map: Map<number, number | null>
}

export type TimeSeriesMode = 'line' | 'area' | 'stack' | 'percent'

/** 堆疊後一條線在每個 x 的上下緣（line / area 時 y0 = 0、y1 = 原值） */
export interface TimeSeriesBand {
  name: string
  /** 與 xs 同長；沒有值時為 null */
  y0: (number | null)[]
  y1: (number | null)[]
  /** 原始值（百分比模式時仍是原值，tooltip 用） */
  raw: (number | null)[]
}

/** x 是否為時間：任何一個是 Date 或字串 */
export function isTimeX(series: readonly TimeSeriesInput[]): boolean {
  return series.some((s) => s.data.some(({ x }) => x instanceof Date || typeof x === 'string'))
}

/** x 換成數字；無法解析時回傳 NaN */
export function toXNumber(x: TimeSeriesX): number {
  if (x instanceof Date) return x.getTime()
  if (typeof x === 'string') return new Date(x).getTime()
  return x
}

const cleanY = (y: number | null | undefined) => (typeof y === 'number' && Number.isFinite(y) ? y : null)

export function normalizeSeries(series: readonly TimeSeriesInput[]): TimeSeriesNormalized[] {
  return series.map((s) => {
    const map = new Map<number, number | null>()
    for (const d of s.data) {
      const x = toXNumber(d.x)
      if (!Number.isFinite(x)) continue
      map.set(x, cleanY(d.y))
    }
    const points = [...map.entries()].sort((a, b) => a[0] - b[0]).map(([x, y]) => ({ x, y }))
    return { name: s.name, color: s.color, points, map }
  })
}

/** 所有線的 x 聯集（排序、去重） */
export function xUnion(series: readonly TimeSeriesNormalized[]): number[] {
  const set = new Set<number>()
  for (const s of series) for (const p of s.points) set.add(p.x)
  return [...set].sort((a, b) => a - b)
}

/**
 * 每條線在每個 x 的上下緣
 * - line / area：各自從 0 到原值
 * - stack：依序往上疊，沒有值的當 0（但 raw 仍是 null）；顯示中的線在這個 x 全都沒有值時斷開（上下緣為 null）
 * - percent：疊起來再除以該 x 的合計，0～1
 * @param hidden 隱藏的線（不畫、不算進堆疊與合計；回傳的陣列裡仍有，但全為 null）
 */
export function stackBands(series: readonly TimeSeriesNormalized[], xs: readonly number[], mode: TimeSeriesMode, hidden: ReadonlySet<string> = new Set()): TimeSeriesBand[] {
  const stacked = mode === 'stack' || mode === 'percent'
  const totals = xs.map((x) =>
    series.reduce((a, s) => {
      if (hidden.has(s.name)) return a
      const v = s.map.get(x)
      return a + (typeof v === 'number' && v > 0 ? v : 0)
    }, 0),
  )
  // 🔧 全部的線都沒有值（停線日）時斷開，不要畫成掉到 0
  const anyValue = xs.map((x) => series.some((s) => !hidden.has(s.name) && typeof s.map.get(x) === 'number'))
  const base = xs.map(() => 0)
  return series.map((s) => {
    const raw = xs.map((x) => (s.map.has(x) ? (s.map.get(x) ?? null) : null))
    if (hidden.has(s.name)) return { name: s.name, y0: xs.map(() => null), y1: xs.map(() => null), raw }
    if (!stacked) return { name: s.name, y0: raw.map((v) => (v === null ? null : 0)), y1: raw, raw }
    const y0: (number | null)[] = []
    const y1: (number | null)[] = []
    xs.forEach((_, k) => {
      if (!anyValue[k]) {
        y0.push(null)
        y1.push(null)
        return
      }
      // 🔧 堆疊只疊正值，負值會讓上下緣交錯
      const v = Math.max(0, raw[k] ?? 0)
      const lo = base[k]
      const hi = lo + v
      base[k] = hi
      if (mode === 'percent') {
        const t = totals[k]
        y0.push(t ? lo / t : 0)
        y1.push(t ? hi / t : 0)
      } else {
        y0.push(lo)
        y1.push(hi)
      }
    })
    return { name: s.name, y0, y1, raw }
  })
}

/** 顯示中的線在每個 x 的合計（只算正值） */
export function xTotals(bands: readonly TimeSeriesBand[], xs: readonly number[]): number[] {
  return xs.map((_, k) => bands.reduce((a, b) => (b.y1[k] === null ? a : a + Math.max(0, b.raw[k] ?? 0)), 0))
}

/** y 範圍：涵蓋所有上下緣；line 模式不強制從 0 開始，其他模式包含 0 */
export function yExtent(bands: readonly TimeSeriesBand[], mode: TimeSeriesMode, extra: readonly number[] = []): [number, number] {
  if (mode === 'percent') return [0, 1]
  let lo = Infinity
  let hi = -Infinity
  for (const b of bands) {
    // 🔧 line 模式的 y0 恆為 0，算進來會讓 y 軸被迫從 0 開始
    for (const arr of mode === 'line' ? [b.y1] : [b.y0, b.y1]) {
      for (const v of arr) {
        if (v === null) continue
        if (v < lo) lo = v
        if (v > hi) hi = v
      }
    }
  }
  for (const v of extra) {
    if (!Number.isFinite(v)) continue
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  if (!Number.isFinite(lo)) return [0, 1]
  if (mode !== 'line') lo = Math.min(0, lo)
  if (lo === hi) return lo === 0 ? [0, 1] : [Math.min(0, lo * 0.9), hi * 1.1]
  return [lo, hi]
}

/** 有序陣列裡離 x 最近的索引 */
export function nearestIndex(xs: readonly number[], x: number): number {
  if (!xs.length) return -1
  let lo = 0
  let hi = xs.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (xs[mid] <= x) lo = mid
    else hi = mid
  }
  return Math.abs(xs[lo] - x) <= Math.abs(xs[hi] - x) ? lo : hi
}

/** 縮放範圍內的 x 索引區間（含兩端）；沒有落在範圍內時回傳 null */
export function zoomSlice(xs: readonly number[], domain: readonly [number, number] | null): [number, number] | null {
  if (!xs.length) return null
  if (!domain) return [0, xs.length - 1]
  const [a, b] = domain[0] <= domain[1] ? domain : [domain[1], domain[0]]
  let i0 = xs.findIndex((x) => x >= a)
  let i1 = -1
  for (let k = xs.length - 1; k >= 0; k--) {
    if (xs[k] <= b) {
      i1 = k
      break
    }
  }
  if (i0 < 0 || i1 < 0 || i0 > i1) return null
  // 🔧 兩端各多帶一點，線才會延伸到邊界外（再由 clip-path 裁掉）
  i0 = Math.max(0, i0 - 1)
  i1 = Math.min(xs.length - 1, i1 + 1)
  return [i0, i1]
}

/**
 * 移動平均：每個點和它之前共 window 個點的平均
 * @description 自己沒有值時為 null（線照樣斷開）；開頭湊不到半個視窗時也是 null，避免一兩個點就當平均
 */
export function movingAverage(values: readonly (number | null)[], window: number): (number | null)[] {
  const w = Math.floor(window)
  if (!(w > 1)) return [...values]
  return values.map((v, i) => {
    if (v === null) return null
    let n = 0
    let sum = 0
    for (let k = Math.max(0, i - w + 1); k <= i; k++) {
      const one = values[k]
      if (one === null) continue
      n++
      sum += one
    }
    return n >= w / 2 ? sum / n : null
  })
}

export interface TimeSeriesSpanStat {
  series: string
  /** 範圍內有值的點數 */
  n: number
  mean: number
  min: number
  max: number
  /** 範圍外的平均；沒有點時為 null */
  rest: number | null
}

/** 一段範圍內每條線的平均與範圍外的平均；範圍內沒有值的線不列 */
export function spanStats(xs: readonly number[], series: readonly { name: string; raw: readonly (number | null)[] }[], span: readonly [number, number]): TimeSeriesSpanStat[] {
  const lo = Math.min(span[0], span[1])
  const hi = Math.max(span[0], span[1])
  const avg = (l: readonly number[]) => l.reduce((s, v) => s + v, 0) / l.length
  const out: TimeSeriesSpanStat[] = []
  for (const s of series) {
    const a: number[] = []
    const b: number[] = []
    s.raw.forEach((v, k) => {
      if (v !== null) (xs[k] >= lo && xs[k] <= hi ? a : b).push(v)
    })
    if (a.length) out.push({ series: s.name, n: a.length, mean: avg(a), min: a.reduce((m, v) => Math.min(m, v)), max: a.reduce((m, v) => Math.max(m, v)), rest: b.length ? avg(b) : null })
  }
  return out
}

export interface TimeSeriesLimits {
  lower?: number | null
  upper?: number | null
}

/** 超出界限的點，依時間排（同一時間依線的順序）；剛好等於界限不算 */
export function limitBreaches(series: readonly { raw: readonly (number | null)[] }[], limits: TimeSeriesLimits | null): { series: number; index: number }[] {
  const lower = limits?.lower ?? -Infinity
  const upper = limits?.upper ?? Infinity
  return series.flatMap((s, si) => s.raw.flatMap((v, k) => (v !== null && (v < lower || v > upper) ? [{ series: si, index: k }] : []))).sort((a, b) => a.index - b.index || a.series - b.series)
}
