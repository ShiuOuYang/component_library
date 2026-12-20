/**
 * slope —— 斜率圖（SlopeChart）的計算
 *
 * 每個項目有「前」「後」兩個值，連成一條線：線往上是上升、往下是下降。
 * 這裡負責：方向與好壞判斷、數值範圍、兩側標籤的避讓（標籤擠在一起時往上下推開）。
 */

export interface SlopeDatum {
  name: string
  /** 前期（左側）的值 */
  from: number | null | undefined
  /** 本期（右側）的值 */
  to: number | null | undefined
  /** 指定線的顏色（只在沒有好壞之分時使用） */
  color?: string
}

export type SlopeDirection = 'up' | 'down' | 'flat'
export type SlopeTone = 'better' | 'worse' | 'neutral'

export interface SlopeItem {
  /** 在原始資料中的位置 */
  index: number
  name: string
  from: number
  to: number
  /** to - from */
  delta: number
  /** 變化比例（from 為 0 時為 null） */
  pct: number | null
  direction: SlopeDirection
  /** 依 higherIsBetter 判斷是改善還是惡化；持平或沒有好壞之分時為 neutral */
  tone: SlopeTone
  color?: string
}

export interface SlopeOptions {
  /** true：上升是改善；false：下降是改善；null：只看方向，不分好壞 */
  higherIsBetter?: boolean | null
  /** 變化量的絕對值小於等於這個值時算持平 */
  flatThreshold?: number
}

/** 把資料整理成項目；前後任一個不是有限數值的項目略過 */
export function slopeItems(data: readonly SlopeDatum[], o: SlopeOptions = {}): SlopeItem[] {
  const better = o.higherIsBetter === undefined ? true : o.higherIsBetter
  const flat = Math.max(0, o.flatThreshold ?? 0)
  const out: SlopeItem[] = []
  data.forEach((d, index) => {
    const from = Number(d.from)
    const to = Number(d.to)
    if (d.from === null || d.from === undefined || d.to === null || d.to === undefined) return
    if (!Number.isFinite(from) || !Number.isFinite(to)) return
    const delta = to - from
    const direction: SlopeDirection = Math.abs(delta) <= flat ? 'flat' : delta > 0 ? 'up' : 'down'
    let tone: SlopeTone = 'neutral'
    if (direction !== 'flat' && better !== null) tone = (direction === 'up') === better ? 'better' : 'worse'
    out.push({
      index,
      name: String(d.name ?? ''),
      from,
      to,
      delta,
      pct: from === 0 ? null : delta / Math.abs(from),
      direction,
      tone,
      color: d.color,
    })
  })
  return out
}

/** 數值範圍（兩端都納入）；全部相同時上下各放寬一點 */
export function slopeDomain(items: readonly SlopeItem[]): [number, number] {
  if (!items.length) return [0, 1]
  let lo = Infinity
  let hi = -Infinity
  for (const it of items) {
    lo = Math.min(lo, it.from, it.to)
    hi = Math.max(hi, it.from, it.to)
  }
  if (lo === hi) {
    const pad = lo === 0 ? 1 : Math.abs(lo) * 0.1
    return [lo - pad, hi + pad]
  }
  return [lo, hi]
}

/**
 * 標籤避讓：每個標籤想放在 targets[i]（螢幕座標，往下增加），彼此至少相隔 gap，且落在 [lo, hi] 之內。
 * 重疊的標籤合成一群、整群以原本位置的平均為中心排開，再和前一群比較，直到不重疊。
 * 空間不夠放全部時，從 lo 開始依序排（最下面的會超出 hi）。
 * @returns 與 targets 同順序的位置
 */
export function spreadLabels(targets: readonly number[], gap: number, lo: number, hi: number): number[] {
  const n = targets.length
  if (!n) return []
  const order = targets.map((_, i) => i).sort((a, b) => targets[a] - targets[b] || a - b)
  interface Cluster { first: number; count: number; sum: number; top: number }
  const place = (c: Cluster) => {
    const span = (c.count - 1) * gap
    const ideal = c.sum / c.count - span / 2
    c.top = Math.max(lo, Math.min(ideal, hi - span))
  }
  const clusters: Cluster[] = []
  order.forEach((idx, k) => {
    const c: Cluster = { first: k, count: 1, sum: targets[idx], top: 0 }
    place(c)
    clusters.push(c)
    // 和前一群重疊就合併（合併後位置會變，可能又和更前面的重疊）
    while (clusters.length > 1) {
      const cur = clusters[clusters.length - 1]
      const prev = clusters[clusters.length - 2]
      if (prev.top + prev.count * gap <= cur.top + 1e-9) break
      prev.count += cur.count
      prev.sum += cur.sum
      clusters.pop()
      place(prev)
    }
  })
  const out = new Array<number>(n)
  for (const c of clusters) {
    // place 先夾 hi 再夾 lo：空間不夠時整群從 lo 開始
    for (let j = 0; j < c.count; j++) out[order[c.first + j]] = c.top + j * gap
  }
  return out
}

export interface SlopeSummary {
  up: number
  down: number
  flat: number
  better: number
  worse: number
  /** 變化最大的上升與下降項目（依變化量） */
  maxUp: SlopeItem | null
  maxDown: SlopeItem | null
}

export function slopeSummary(items: readonly SlopeItem[]): SlopeSummary {
  const s: SlopeSummary = { up: 0, down: 0, flat: 0, better: 0, worse: 0, maxUp: null, maxDown: null }
  for (const it of items) {
    s[it.direction]++
    if (it.tone === 'better') s.better++
    else if (it.tone === 'worse') s.worse++
    if (it.direction === 'up' && (!s.maxUp || it.delta > s.maxUp.delta)) s.maxUp = it
    if (it.direction === 'down' && (!s.maxDown || it.delta < s.maxDown.delta)) s.maxDown = it
  }
  return s
}

/** 變化最大的項目：gains 改善（不分好壞時為上升）、losses 惡化（或下降），各依變化量絕對值由大到小 */
export function slopeMovers(items: readonly SlopeItem[], n = 3): { gains: SlopeItem[]; losses: SlopeItem[] } {
  const byAbs = (a: SlopeItem, b: SlopeItem) => Math.abs(b.delta) - Math.abs(a.delta) || a.index - b.index
  const gains = items.filter((it) => it.tone === 'better' || (it.tone === 'neutral' && it.direction === 'up'))
  const losses = items.filter((it) => it.tone === 'worse' || (it.tone === 'neutral' && it.direction === 'down'))
  const k = Math.max(0, Math.floor(n))
  return { gains: gains.sort(byAbs).slice(0, k), losses: losses.sort(byAbs).slice(0, k) }
}

export interface SlopeSelectionStats {
  count: number
  fromMean: number
  toMean: number
  /** toMean − fromMean */
  delta: number
  /** 變化比例（fromMean 為 0 時 null） */
  pct: number | null
}

/** 選取項目的前後平均 */
export function slopeSelectionStats(items: readonly SlopeItem[], names: readonly string[]): SlopeSelectionStats | null {
  const set = new Set(names)
  const sel = items.filter((it) => set.has(it.name))
  if (!sel.length) return null
  const fromMean = sel.reduce((a, it) => a + it.from, 0) / sel.length
  const toMean = sel.reduce((a, it) => a + it.to, 0) / sel.length
  const delta = toMean - fromMean
  return { count: sel.length, fromMean, toMean, delta, pct: fromMean !== 0 ? delta / Math.abs(fromMean) : null }
}
