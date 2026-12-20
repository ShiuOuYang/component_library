/**
 * 邊際分布散佈圖的計算
 * - 點：取出 x、y 都是數字的列
 * - 最小平方迴歸線（相關係數用 correlation.ts 的 pearson）
 * - 邊際直方圖：等寬分箱，另算出落在選取範圍內的個數
 */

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
