/**
 * 邊際分布散佈圖的計算
 * - 點：取出 x、y 都是數字的列
 * - 最小平方迴歸線（相關係數用 correlation.ts 的 pearson）
 * - 邊際直方圖：等寬分箱，另算出落在選取範圍內的個數
 */

import { pearson } from './correlation'
import { extentOf } from './extent'

export interface MarginalPoint {
  /** 原始資料列索引 */
  index: number
  x: number
  y: number
  label: string
  group: string
  datum: Record<string, unknown>
}

export interface MarginalBin {
  x0: number
  x1: number
  /** 落在這一箱的點（索引） */
  indices: number[]
  count: number
  /** 其中在選取範圍內的個數 */
  selected: number
}

export interface BrushRange {
  x: [number, number]
  y: [number, number]
}

export interface PointOptions {
  xField: string
  yField: string
  labelField?: string
  groupField?: string
}

const num = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN)

export function marginalPoints(data: readonly Record<string, unknown>[], opts: PointOptions): MarginalPoint[] {
  const out: MarginalPoint[] = []
  data.forEach((d, index) => {
    if (!d || typeof d !== 'object') return
    const x = num(d[opts.xField])
    const y = num(d[opts.yField])
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    const label = opts.labelField && d[opts.labelField] != null ? String(d[opts.labelField]) : String(index + 1)
    const group = opts.groupField ? String(d[opts.groupField] ?? '') : ''
    out.push({ index, x, y, label, group, datum: d })
  })
  return out
}

/** 最小平方迴歸 y = a + b·x；少於 2 點或 x 沒有變異時為 null */
export function marginalFit(points: readonly { x: number; y: number }[]): { slope: number; intercept: number } | null {
  const n = points.length
  if (n < 2) return null
  const mx = points.reduce((s, p) => s + p.x, 0) / n
  const my = points.reduce((s, p) => s + p.y, 0) / n
  let sxx = 0
  let sxy = 0
  for (const p of points) {
    sxx += (p.x - mx) ** 2
    sxy += (p.x - mx) * (p.y - my)
  }
  if (sxx <= 0) return null
  const slope = sxy / sxx
  return { slope, intercept: my - slope * mx }
}

/** 點是否在選取範圍內（含邊界） */
export function inBrush(p: { x: number; y: number }, b: BrushRange | null): boolean {
  if (!b) return false
  return p.x >= Math.min(b.x[0], b.x[1]) && p.x <= Math.max(b.x[0], b.x[1]) && p.y >= Math.min(b.y[0], b.y[1]) && p.y <= Math.max(b.y[0], b.y[1])
}

/**
 * 等寬分箱：thresholds 為內部切點（由 d3 nice 刻度產生），最後一箱含右端點
 * selectedSet：選取範圍內的點索引
 */
export function marginalBins(points: readonly MarginalPoint[], axis: 'x' | 'y', edges: readonly number[], selectedSet?: ReadonlySet<number>): MarginalBin[] {
  if (edges.length < 2) return []
  const bins: MarginalBin[] = []
  for (let k = 0; k < edges.length - 1; k++) bins.push({ x0: edges[k], x1: edges[k + 1], indices: [], count: 0, selected: 0 })
  const last = bins.length - 1
  for (const p of points) {
    const v = p[axis]
    if (v < edges[0] || v > edges[edges.length - 1]) continue
    let k = 0
    while (k < last && v >= bins[k].x1) k++
    bins[k].indices.push(p.index)
    bins[k].count++
    if (selectedSet?.has(p.index)) bins[k].selected++
  }
  return bins
}

export interface MarginalLimits {
  /** 各軸的 [下限, 上限]；null 表示沒有那一側 */
  x?: readonly [number | null, number | null] | null
  y?: readonly [number | null, number | null] | null
}

/** 點在哪一軸超出規格（剛好等於界限不算超出） */
export function marginalOut(p: { x: number; y: number }, limits: MarginalLimits | null | undefined): { x: boolean; y: boolean } {
  const beyond = (v: number, l: readonly [number | null, number | null] | null | undefined) =>
    !!l && ((typeof l[0] === 'number' && v < l[0]) || (typeof l[1] === 'number' && v > l[1]))
  return { x: beyond(p.x, limits?.x), y: beyond(p.y, limits?.y) }
}

export interface MarginalGroupStat {
  group: string
  n: number
  /** 相關係數；點太少或沒有變異時為 null */
  r: number | null
  fit: { slope: number; intercept: number } | null
  /** 這一組 x 的範圍（迴歸線只畫到這裡，不外推） */
  x: [number, number]
}

/** 每組自己的相關與迴歸，依出現順序；沒有組名的點不算 */
export function marginalGroupStats(points: readonly MarginalPoint[]): MarginalGroupStat[] {
  const map = new Map<string, MarginalPoint[]>()
  for (const p of points) if (p.group) map.set(p.group, [...(map.get(p.group) ?? []), p])
  return [...map].map(([group, ps]) => {
    const xs = ps.map((p) => p.x)
    return { group, n: ps.length, r: pearson(xs, ps.map((p) => p.y)), fit: marginalFit(ps), x: extentOf(xs) }
  })
}

export interface MarginalBrushComparison {
  n: number
  rest: number
  /** 框內平均 − 框外平均 */
  dx: number
  dy: number
  /** 框內、框外超出規格的比例（0～1）；沒有規格時為 null */
  outInside: number | null
  outRest: number | null
}

/** 框內與框外比較；任一邊沒有點時為 null */
export function compareBrush(points: readonly MarginalPoint[], brush: BrushRange | null, limits?: MarginalLimits | null): MarginalBrushComparison | null {
  const a = points.filter((p) => inBrush(p, brush))
  const b = points.filter((p) => !inBrush(p, brush))
  if (!a.length || !b.length) return null
  const mean = (l: readonly MarginalPoint[], k: 'x' | 'y') => l.reduce((s, p) => s + p[k], 0) / l.length
  const share = (l: readonly MarginalPoint[]) =>
    limits
      ? l.filter((p) => {
          const o = marginalOut(p, limits)
          return o.x || o.y
        }).length / l.length
      : null
  return { n: a.length, rest: b.length, dx: mean(a, 'x') - mean(b, 'x'), dy: mean(a, 'y') - mean(b, 'y'), outInside: share(a), outRest: share(b) }
}
