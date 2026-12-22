/**
 * 平行座標圖（ParallelCoordinatesChart）的刻度與篩選
 *
 *   - 每個參數一條垂直軸，各自的範圍（不給時依資料，取整）；reverse 讓「越小越好」的軸反過來
 *   - 每一筆資料是一條折線，經過每條軸上自己的值
 *   - 框選（brush）：在軸上框出一段範圍，所有軸的條件都符合的線才算「選到」
 */

import * as d3 from 'd3'

export interface ParallelAxis {
  key: string
  label: string
  unit?: string
  /** 範圍；不給時依資料取整 */
  domain?: [number, number]
  /** 反轉（小的在上面） */
  reverse?: boolean
}

export type ParallelRow = Record<string, unknown>

/** 數值：數字或可轉成數字的字串；null、空字串、其他都不算（Number(null) 是 0，不能直接用） */
export const toNum = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}

/** 每條軸的範圍：[下, 上]（數值） */
export function axisDomains(rows: ParallelRow[], axes: ParallelAxis[]): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {}
  for (const a of axes) {
    if (a.domain) {
      out[a.key] = a.domain
      continue
    }
    const vals = rows.map((r) => toNum(r[a.key])).filter((n): n is number => n !== null)
    const [lo, hi] = vals.length ? (d3.extent(vals) as [number, number]) : [0, 1]
    const pad = lo === hi ? Math.abs(lo) * 0.1 || 1 : 0
    out[a.key] = d3
      .scaleLinear()
      .domain([lo - pad, hi + pad])
      .nice()
      .domain() as [number, number]
  }
  return out
}

/** 值在軸上的比例：0 = 底、1 = 頂（reverse 時相反）；非數值回傳 null */
export function axisRatio(v: unknown, domain: [number, number], reverse = false): number | null {
  const n = toNum(v)
  if (n === null) return null
  const [lo, hi] = domain
  const r = hi === lo ? 0.5 : (n - lo) / (hi - lo)
  return reverse ? 1 - r : r
}

export type Brushes = Record<string, [number, number]>

/** 這一筆是否符合所有框選（沒有值的軸不符合） */
export function passesBrushes(row: ParallelRow, brushes: Brushes): boolean {
  for (const [key, [a, b]] of Object.entries(brushes)) {
    const n = toNum(row[key])
    if (n === null || n < Math.min(a, b) || n > Math.max(a, b)) return false
  }
  return true
}

/** 軸換位置：把 from 移到 to（不改原陣列） */
export function moveAxis(order: string[], from: number, to: number): string[] {
  if (from === to || from < 0 || from >= order.length) return order
  const next = [...order]
  const [x] = next.splice(from, 1)
  next.splice(Math.max(0, Math.min(next.length, to)), 0, x)
  return next
}

/** 拖曳軸到 x（像素）時應該排到第幾個：依其他軸的位置 */
export function indexAtX(x: number, positions: number[]): number {
  let i = 0
  while (i < positions.length && x > positions[i]) i++
  return i
}

/**
 * 離 (x, y) 最近的線段。算的是到線的垂直距離：很斜的線，上下差很多也可能很近
 * @param segments 每條線在左右兩軸的 y；有缺值的那一段沒有畫線
 * @param width 兩軸的距離；x 從左邊那條軸算起
 * @returns 第幾條；一樣近時取後面的（畫在上面）；都比 maxDistance 遠時為 -1
 */
export function nearestSegment(segments: readonly (readonly [number | null, number | null])[], width: number, x: number, y: number, maxDistance: number): number {
  let best = -1
  let bestD = maxDistance
  segments.forEach(([y0, y1], i) => {
    if (y0 === null || y1 === null) return
    const slope = width > 0 ? (y1 - y0) / width : 0
    const d = Math.abs(y0 + slope * x - y) / Math.hypot(1, slope)
    if (d <= bestD) [best, bestD] = [i, d]
  })
  return best
}

export interface OutcomeComparison {
  /** 選到與其他各有幾筆（有結果值的） */
  n: number
  rest: number
  mean: number
  restMean: number
}

/** 框選到的與其他的在某個結果欄位（良率、不良率）差多少；任一邊沒有值時為 null */
export function compareOutcome(rows: readonly ParallelRow[], brushes: Brushes, key: string): OutcomeComparison | null {
  const a: number[] = []
  const b: number[] = []
  for (const r of rows) {
    const v = toNum(r[key])
    if (v !== null) (passesBrushes(r, brushes) ? a : b).push(v)
  }
  if (!a.length || !b.length) return null
  return { n: a.length, rest: b.length, mean: d3.mean(a) as number, restMean: d3.mean(b) as number }
}

export interface BestWindowOptions {
  /** 取結果最好的多少比例（0～1），預設 0.2，至少 3 筆 */
  share?: number
  higherIsBetter?: boolean
  /** 框住這些資料中間的多少比例（0～1），預設 0.8 */
  coverage?: number
}

/**
 * 結果最好的那些資料，參數集中在哪裡
 * @description 每個參數取最好那群的中間 80%；範圍不到全部資料的四分之三才算集中，散得和全部差不多的參數不框
 * @returns 可以直接當作框選範圍；找不到集中的參數時是空物件
 */
export function bestWindow(rows: readonly ParallelRow[], keys: readonly string[], outcome: string, options: BestWindowOptions = {}): Brushes {
  const { share = 0.2, higherIsBetter = true, coverage = 0.8 } = options
  const sorted = rows
    .map((row) => ({ row, v: toNum(row[outcome]) }))
    .filter((r): r is { row: ParallelRow; v: number } => r.v !== null)
    .sort((a, b) => (higherIsBetter ? b.v - a.v : a.v - b.v))
  const top = sorted.slice(0, Math.max(3, Math.ceil(sorted.length * Math.min(1, Math.max(0, share)))))
  const tail = (1 - Math.min(1, Math.max(0, coverage))) / 2
  const span = (list: typeof sorted, key: string): [number, number] | null => {
    const v = list
      .map((r) => toNum(r.row[key]))
      .filter((n): n is number => n !== null)
      .sort(d3.ascending)
    return v.length >= 3 ? [d3.quantileSorted(v, tail) as number, d3.quantileSorted(v, 1 - tail) as number] : null
  }
  const out: Brushes = {}
  for (const key of keys) {
    if (key === outcome) continue
    const a = span(top, key)
    const all = span(sorted, key)
    if (a && all && all[1] > all[0] && (a[1] - a[0]) / (all[1] - all[0]) <= 0.75) out[key] = a
  }
  return out
}
