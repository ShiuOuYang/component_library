/**
 * 堆疊長條圖的計算（純函式，方便測試）
 *
 * 資料一列一個類別（例如一天、一條線），系列是欄位（例如各不良類別、各班）。
 * - stacked：同一類別的系列往上疊；負值往下疊（各自從 0 開始）
 * - percent：每個類別疊滿 100%（只算正值）
 * - grouped：系列並排，各自從 0 開始
 */

export type StackedBarMode = 'stacked' | 'grouped' | 'percent'

export interface StackedSeries {
  key: string
  label?: string
  color?: string
}

export interface StackedSegment {
  /** 系列在 series 裡的位置（顏色依它，不因隱藏而改變） */
  seriesIndex: number
  series: string
  label: string
  value: number
  /** 在數值軸上的起訖（percent 時為 0～1） */
  y0: number
  y1: number
  /** 占該類別正值合計的比例 */
  share: number
}

export interface StackedCategory {
  /** 原始資料的位置 */
  index: number
  key: string
  total: number
  /** 只含可見系列 */
  segments: StackedSegment[]
  datum: Record<string, unknown>
}

export interface StackedLayoutOptions {
  categoryField?: string
  series?: readonly StackedSeries[]
  mode?: StackedBarMode
  /** 隱藏的系列 key */
  hidden?: readonly string[]
  /** total-desc：依合計由大到小；none：照資料順序 */
  sort?: 'none' | 'total-desc'
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** 沒有指定系列時：取第一列以外類別欄位的數值欄位 */
export function inferSeries(data: readonly Record<string, unknown>[], categoryField = 'category'): StackedSeries[] {
  const keys: string[] = []
  for (const d of data) {
    for (const k of Object.keys(d)) {
      if (k === categoryField || keys.includes(k)) continue
      if (num(d[k]) !== null) keys.push(k)
    }
  }
  return keys.map((key) => ({ key, label: key }))
}

export function stackLayout(data: readonly Record<string, unknown>[], o: StackedLayoutOptions = {}): StackedCategory[] {
  const cf = o.categoryField ?? 'category'
  const series = o.series?.length ? o.series : inferSeries(data, cf)
  const hidden = new Set(o.hidden ?? [])
  const mode = o.mode ?? 'stacked'
  const out: StackedCategory[] = data.map((datum, index) => {
    const vals = series.map((s, si) => ({ s, si, v: num(datum[s.key]) ?? 0 })).filter((x) => !hidden.has(x.s.key))
    const posTotal = vals.reduce((a, x) => a + Math.max(0, x.v), 0)
    let up = 0
    let down = 0
    const segments: StackedSegment[] = vals.map(({ s, si, v }) => {
      let y0 = 0
      let y1 = v
      if (mode === 'stacked') {
        if (v >= 0) {
          y0 = up
          y1 = up += v
        } else {
          y1 = down
          y0 = down += v
        }
      } else if (mode === 'percent') {
        const p = posTotal > 0 ? Math.max(0, v) / posTotal : 0
        y0 = up
        y1 = up += p
      } else if (v < 0) {
        y0 = v
        y1 = 0
      }
      return { seriesIndex: si, series: s.key, label: s.label ?? s.key, value: v, y0, y1, share: posTotal > 0 ? Math.max(0, v) / posTotal : 0 }
    })
    return { index, key: String(datum[cf] ?? index), total: vals.reduce((a, x) => a + x.v, 0), segments, datum }
  })
  if (o.sort === 'total-desc') out.sort((a, b) => b.total - a.total || a.index - b.index)
  return out
}

/** 數值軸範圍：一定包含 0；percent 為 [0, 1]；全部 0 時 [0, 1] */
export function stackDomain(cats: readonly StackedCategory[], mode: StackedBarMode = 'stacked'): [number, number] {
  if (mode === 'percent') return [0, 1]
  let lo = 0
  let hi = 0
  for (const c of cats) {
    for (const s of c.segments) {
      lo = Math.min(lo, s.y0, s.y1)
      hi = Math.max(hi, s.y0, s.y1)
    }
  }
  if (lo === 0 && hi === 0) return [0, 1]
  return [lo, hi]
}

/** 各系列合計（只算可見類別；用在圖例） */
export function seriesTotals(cats: readonly StackedCategory[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const c of cats) for (const s of c.segments) m.set(s.series, (m.get(s.series) ?? 0) + s.value)
  return m
}

export type StackMove = 'left' | 'right' | 'up' | 'down' | 'first' | 'last'

/**
 * 鍵盤移動：← → 換類別（系列盡量保持同一個）、↑ ↓ 換系列（堆疊時 ↑ 往上一段）
 * @returns 新的 { c, s }；s 是該類別 segments 的位置
 */
export function stackStep(cats: readonly StackedCategory[], c: number, s: number, move: StackMove): { c: number; s: number } {
  const n = cats.length
  if (!n) return { c: 0, s: 0 }
  const clampC = (x: number) => Math.min(n - 1, Math.max(0, x))
  const segCount = (ci: number) => cats[ci].segments.length
  const keepSeries = (from: number, to: number): number => {
    const key = cats[from]?.segments[s]?.series
    const j = cats[to].segments.findIndex((x) => x.series === key)
    return j >= 0 ? j : Math.min(Math.max(0, segCount(to) - 1), Math.max(0, s))
  }
  switch (move) {
    case 'left': {
      const nc = clampC(c - 1)
      return { c: nc, s: keepSeries(c, nc) }
    }
    case 'right': {
      const nc = clampC(c + 1)
      return { c: nc, s: keepSeries(c, nc) }
    }
    case 'up':
      return { c, s: Math.min(Math.max(0, segCount(c) - 1), s + 1) }
    case 'down':
      return { c, s: Math.max(0, s - 1) }
    case 'first':
      return { c: 0, s: keepSeries(c, 0) }
    default:
      return { c: n - 1, s: keepSeries(c, n - 1) }
  }
}
