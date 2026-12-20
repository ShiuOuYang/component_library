/**
 * 發散長條圖（李克特量表、滿意度問卷）的資料整理。
 *
 * 每一列是一題（或一個部門），counts 依序是各級的人數，從最負面到最正面（例如「非常不同意」→「非常同意」）。
 * 負面的級往左畫、正面的往右畫，中間那條線就是「好壞的分界」：一眼看出哪題正面多、哪題負面多。
 *
 * 級數是奇數時中間那級是中立：
 *   split —— 中立跨在中線兩側各一半（最常見，總長一樣，方便比較）
 *   side  —— 中立另外畫在右側一欄，主圖只比正面與負面
 */

export interface DivergingBarDatum {
  label: string
  /** 各級的數量，順序與 levels 相同（最負面 → 最正面） */
  counts: readonly (number | null | undefined)[]
}

export type DivergingNeutral = 'split' | 'side'
export type DivergingMode = 'percent' | 'count'
export type DivergingSort = 'none' | 'positive' | 'negative'

export interface DivergingSegment {
  level: number
  /** 原始數量 */
  count: number
  /** 佔該列總數的比例（0～1） */
  share: number
  /** 畫在主圖的起訖（percent 模式是比例、count 模式是數量；負的在中線左側） */
  x0: number
  x1: number
  /** 中立且 neutral=side 時為 true：畫在右側一欄 */
  side: boolean
}

export interface DivergingRow {
  label: string
  /** 原始順序 */
  index: number
  total: number
  /** 各側合計的比例（中立另計） */
  negative: number
  neutral: number
  positive: number
  segments: DivergingSegment[]
}

const clean = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

/** 第幾級是中立（偶數級沒有中立，回傳 -1） */
export function neutralLevel(levels: number): number {
  return levels % 2 === 1 ? (levels - 1) / 2 : -1
}

/** 某一級是負面（-1）、中立（0）或正面（1） */
export function levelSide(level: number, levels: number): -1 | 0 | 1 {
  const mid = (levels - 1) / 2
  if (level === mid) return 0
  return level < mid ? -1 : 1
}

/**
 * 算出每一列各段的位置
 * @param levels 級數（例如 5）
 */
export function divergingRows(
  data: readonly DivergingBarDatum[],
  levels: number,
  o: { neutral?: DivergingNeutral; mode?: DivergingMode } = {},
): DivergingRow[] {
  const neutral = o.neutral ?? 'split'
  const mode = o.mode ?? 'percent'
  const nl = neutralLevel(levels)
  return data.map((d, index) => {
    const counts = Array.from({ length: levels }, (_, i) => clean(d.counts[i]))
    const total = counts.reduce((a, b) => a + b, 0)
    const share = (c: number) => (total ? c / total : 0)
    const size = (c: number) => (mode === 'percent' ? share(c) : c)
    const segments: DivergingSegment[] = []
    const mid = nl >= 0 ? counts[nl] : 0
    // 中立：split 時跨在中線兩側
    const half = nl >= 0 && neutral === 'split' ? size(mid) / 2 : 0
    if (nl >= 0) {
      segments.push({ level: nl, count: mid, share: share(mid), x0: neutral === 'split' ? -half : 0, x1: neutral === 'split' ? half : size(mid), side: neutral === 'side' })
    }
    // 負面：從中線（或中立的左緣）往左，靠近中間的級先畫
    // 🔧 half 為 0 時避免 -0
    let left = half ? -half : 0
    for (let i = Math.ceil(levels / 2) - 1; i >= 0; i--) {
      if (i === nl) continue
      const w = size(counts[i])
      segments.push({ level: i, count: counts[i], share: share(counts[i]), x0: left - w, x1: left, side: false })
      left -= w
    }
    let right = half
    for (let i = Math.floor(levels / 2); i < levels; i++) {
      if (i === nl) continue
      const w = size(counts[i])
      segments.push({ level: i, count: counts[i], share: share(counts[i]), x0: right, x1: right + w, side: false })
      right += w
    }
    segments.sort((a, b) => a.level - b.level)
    const sum = (side: -1 | 1) => counts.reduce((a, c, i) => (levelSide(i, levels) === side ? a + c : a), 0)
    return { label: d.label, index, total, negative: share(sum(-1)), neutral: share(mid), positive: share(sum(1)), segments }
  })
}

/** 列的排序：依正面（或負面）比例由高到低；sortLevel 指定時依那一級的比例 */
export function sortDivergingRows(rows: readonly DivergingRow[], sort: DivergingSort, sortLevel: number | null = null): DivergingRow[] {
  const out = [...rows]
  const key = (r: DivergingRow) => {
    if (sortLevel !== null) return r.segments.find((s) => s.level === sortLevel)?.share ?? 0
    if (sort === 'positive') return r.positive
    if (sort === 'negative') return r.negative
    return 0
  }
  if (sortLevel === null && sort === 'none') return out
  // 穩定排序：比例相同時保留原始順序
  return out.sort((a, b) => key(b) - key(a) || a.index - b.index)
}

/** 主圖左右各要畫多寬（對稱，中線在正中間） */
export function divergingExtent(rows: readonly DivergingRow[]): number {
  let m = 0
  for (const r of rows) {
    for (const s of r.segments) {
      if (s.side) continue
      m = Math.max(m, -s.x0, s.x1)
    }
  }
  return m
}

/** 右側中立欄的最大值 */
export function divergingSideMax(rows: readonly DivergingRow[]): number {
  let m = 0
  for (const r of rows) for (const s of r.segments) if (s.side) m = Math.max(m, s.x1)
  return m
}

/** 淨分：正面比例 − 負面比例（−1～1） */
export function divergingNet(row: Pick<DivergingRow, 'positive' | 'negative'>): number {
  return row.positive - row.negative
}

export interface DivergingComparison {
  /** 先選的列 */
  a: string
  /** 後選的列；差 = b − a */
  b: string
  positiveDiff: number
  negativeDiff: number
  neutralDiff: number
  netDiff: number
}

/** b 相對 a 的差異（比例的差，乘 100 就是百分點） */
export function compareDivergingRows(a: DivergingRow, b: DivergingRow): DivergingComparison {
  return {
    a: a.label,
    b: b.label,
    positiveDiff: b.positive - a.positive,
    negativeDiff: b.negative - a.negative,
    neutralDiff: b.neutral - a.neutral,
    netDiff: divergingNet(b) - divergingNet(a),
  }
}
