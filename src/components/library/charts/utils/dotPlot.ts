/**
 * 點圖（Cleveland dot plot）的計算（純函式，方便測試）
 *
 * 一列一個類別，每個系列一個點畫在同一條數值軸上，點之間連一條線表示差距：
 * 各線三班的不良率、各機台早中晚的 Cycle Time、各廠今年與去年的能耗。
 */

export interface DotSeries {
  key: string
  label?: string
  color?: string
}

export interface DotValue {
  series: string
  /** 系列在 series 裡的位置（顏色依它） */
  seriesIndex: number
  label: string
  value: number
}

export interface DotPlotRow {
  /** 原始資料的位置 */
  index: number
  key: string
  /** 可見系列中有數值的點，依數值由小到大 */
  values: DotValue[]
  min: number | null
  max: number | null
  /** max − min；少於兩個點時為 0 */
  range: number
  mean: number | null
  datum: Record<string, unknown>
}

/** none、range-desc（差距大到小）、max-desc、min-asc，或 'series:<key>' 依某系列由大到小 */
export type DotPlotSort = 'none' | 'range-desc' | 'max-desc' | 'min-asc' | `series:${string}`

export interface DotPlotOptions {
  categoryField?: string
  series?: readonly DotSeries[]
  hidden?: readonly string[]
  sort?: DotPlotSort
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** 沒有指定系列時：取類別欄位以外的數值欄位 */
export function inferDotSeries(data: readonly Record<string, unknown>[], categoryField = 'category'): DotSeries[] {
  const keys: string[] = []
  for (const d of data) for (const k of Object.keys(d)) if (k !== categoryField && !keys.includes(k) && num(d[k]) !== null) keys.push(k)
  return keys.map((key) => ({ key, label: key }))
}

export function dotPlotRows(data: readonly Record<string, unknown>[], o: DotPlotOptions = {}): DotPlotRow[] {
  const cf = o.categoryField ?? 'category'
  const series = o.series?.length ? o.series : inferDotSeries(data, cf)
  const hidden = new Set(o.hidden ?? [])
  const rows: DotPlotRow[] = data.map((datum, index) => {
    const values: DotValue[] = []
    series.forEach((s, si) => {
      if (hidden.has(s.key)) return
      const v = num(datum[s.key])
      if (v !== null) values.push({ series: s.key, seriesIndex: si, label: s.label ?? s.key, value: v })
    })
    values.sort((a, b) => a.value - b.value || a.seriesIndex - b.seriesIndex)
    const min = values.length ? values[0].value : null
    const max = values.length ? values[values.length - 1].value : null
    return {
      index,
      key: String(datum[cf] ?? index),
      values,
      min,
      max,
      range: min !== null && max !== null ? max - min : 0,
      mean: values.length ? values.reduce((a, v) => a + v.value, 0) / values.length : null,
      datum,
    }
  })
  const sort = o.sort ?? 'none'
  const by = (f: (r: DotPlotRow) => number | null, desc: boolean) =>
    rows.sort((a, b) => {
      const va = f(a)
      const vb = f(b)
      // 沒有值的排最後
      if (va === null || vb === null) return (va === null ? 1 : 0) - (vb === null ? 1 : 0) || a.index - b.index
      return (desc ? vb - va : va - vb) || a.index - b.index
    })
  if (sort === 'range-desc') by((r) => (r.values.length ? r.range : null), true)
  else if (sort === 'max-desc') by((r) => r.max, true)
  else if (sort === 'min-asc') by((r) => r.min, false)
  else if (sort.startsWith('series:')) {
    const key = sort.slice(7)
    by((r) => r.values.find((v) => v.series === key)?.value ?? null, true)
  }
  return rows
}

/** 數值軸範圍：含參考值，左右各留 5%；只有一個值時上下各 10%（0 時 ±1） */
export function dotDomain(rows: readonly DotPlotRow[], reference?: number | null): [number, number] {
  let lo = Infinity
  let hi = -Infinity
  for (const r of rows) {
    if (r.min !== null) lo = Math.min(lo, r.min)
    if (r.max !== null) hi = Math.max(hi, r.max)
  }
  if (reference !== null && reference !== undefined && Number.isFinite(reference)) {
    lo = Math.min(lo, reference)
    hi = Math.max(hi, reference)
  }
  if (!Number.isFinite(lo)) return [0, 1]
  if (lo === hi) {
    const d = lo === 0 ? 1 : Math.abs(lo) * 0.1
    return [lo - d, hi + d]
  }
  const pad = (hi - lo) * 0.05
  return [lo - pad, hi + pad]
}

/** 差距最大的一列 */
export function widestRow(rows: readonly DotPlotRow[]): DotPlotRow | null {
  let best: DotPlotRow | null = null
  for (const r of rows) if (r.values.length >= 2 && (!best || r.range > best.range)) best = r
  return best
}

export type DotMove = 'up' | 'down' | 'left' | 'right' | 'first' | 'last'

/**
 * 鍵盤移動：↑ ↓ 換列（盡量停在同一個系列）、← → 在同一列的點之間（由小到大）移動
 * @returns { r, d }：列位置與該列 values 的位置
 */
export function dotStep(rows: readonly DotPlotRow[], r: number, d: number, move: DotMove): { r: number; d: number } {
  const n = rows.length
  if (!n) return { r: 0, d: 0 }
  const clampR = (x: number) => Math.min(n - 1, Math.max(0, x))
  const keep = (to: number): number => {
    const key = rows[r]?.values[d]?.series
    const j = rows[to].values.findIndex((v) => v.series === key)
    return j >= 0 ? j : Math.min(Math.max(0, rows[to].values.length - 1), Math.max(0, d))
  }
  switch (move) {
    case 'up': {
      const nr = clampR(r - 1)
      return { r: nr, d: keep(nr) }
    }
    case 'down': {
      const nr = clampR(r + 1)
      return { r: nr, d: keep(nr) }
    }
    case 'left':
      return { r, d: Math.max(0, d - 1) }
    case 'right':
      return { r, d: Math.min(Math.max(0, (rows[r]?.values.length ?? 1) - 1), d + 1) }
    case 'first':
      return { r: 0, d: keep(0) }
    default:
      return { r: n - 1, d: keep(n - 1) }
  }
}
