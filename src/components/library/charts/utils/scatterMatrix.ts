/**
 * 散佈圖矩陣（scatter plot matrix, SPLOM）計算
 *
 * 多個製程參數兩兩畫散佈圖：下三角是散佈圖、上三角是相關係數、對角線是分布。
 * 一次看出哪些參數彼此相關、哪些點在每一張圖都偏離。
 */
import { pearson } from './correlation'

export interface MatrixField {
  key: string
  label?: string
  unit?: string
}

export interface MatrixColumn {
  key: string
  label: string
  unit: string
  /** 每一列的值；非數字為 null */
  values: Array<number | null>
  extent: [number, number]
}

export interface MatrixBin {
  x0: number
  x1: number
  count: number
}

export interface MatrixBrush {
  /** 框選的兩個欄位 */
  x: string
  y: string
  x0: number
  x1: number
  y0: number
  y1: number
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}

/** 推測數值欄位：第一列裡是數字的欄位（排除指定欄位） */
export function inferMatrixFields(data: readonly Record<string, unknown>[], exclude: readonly string[] = []): MatrixField[] {
  const first = data.find((d) => d && typeof d === 'object')
  if (!first) return []
  return Object.keys(first)
    .filter((k) => !exclude.includes(k) && data.some((d) => typeof d[k] === 'number'))
    .map((key) => ({ key }))
}

/** 每個欄位一欄：值與範圍（全部相同時上下各留一點） */
export function matrixColumns(data: readonly Record<string, unknown>[], fields: readonly MatrixField[]): MatrixColumn[] {
  return fields.map((f) => {
    const values = data.map((d) => num(d[f.key]))
    const ok = values.filter((v): v is number => v !== null)
    let lo = ok.length ? Math.min(...ok) : 0
    let hi = ok.length ? Math.max(...ok) : 1
    if (lo === hi) {
      const pad = lo === 0 ? 1 : Math.abs(lo) * 0.1
      lo -= pad
      hi += pad
    }
    return { key: f.key, label: f.label ?? f.key, unit: f.unit ?? '', values, extent: [lo, hi] as [number, number] }
  })
}

/** 兩欄都有值的列才算相關係數；少於 3 筆為 null */
export function pairCorrelation(a: MatrixColumn, b: MatrixColumn): { r: number | null; n: number } {
  const xs: number[] = []
  const ys: number[] = []
  a.values.forEach((v, i) => {
    const w = b.values[i]
    if (v !== null && w !== null && w !== undefined) {
      xs.push(v)
      ys.push(w)
    }
  })
  return { r: xs.length >= 3 ? pearson(xs, ys) : null, n: xs.length }
}

/** 對角線的分布：等寬分箱 */
export function columnBins(col: MatrixColumn, bins = 10): MatrixBin[] {
  const n = Math.max(1, Math.floor(bins))
  const [lo, hi] = col.extent
  const w = (hi - lo) / n
  const out: MatrixBin[] = Array.from({ length: n }, (_, i) => ({ x0: lo + i * w, x1: lo + (i + 1) * w, count: 0 }))
  for (const v of col.values) {
    if (v === null) continue
    const i = Math.min(n - 1, Math.max(0, Math.floor((v - lo) / w)))
    out[i].count++
  }
  return out
}

/** 框選：回傳落在範圍內的列位置（兩欄都要有值） */
export function brushIndices(columns: readonly MatrixColumn[], brush: MatrixBrush): number[] {
  const cx = columns.find((c) => c.key === brush.x)
  const cy = columns.find((c) => c.key === brush.y)
  if (!cx || !cy) return []
  const [x0, x1] = brush.x0 <= brush.x1 ? [brush.x0, brush.x1] : [brush.x1, brush.x0]
  const [y0, y1] = brush.y0 <= brush.y1 ? [brush.y0, brush.y1] : [brush.y1, brush.y0]
  const out: number[] = []
  cx.values.forEach((v, i) => {
    const w = cy.values[i]
    if (v !== null && w !== null && w !== undefined && v >= x0 && v <= x1 && w >= y0 && w <= y1) out.push(i)
  })
  return out
}

/** 相關最強的一對（|r| 最大） */
export function strongestPair(columns: readonly MatrixColumn[]): { a: string; b: string; r: number } | null {
  let best: { a: string; b: string; r: number } | null = null
  for (let i = 0; i < columns.length; i++) {
    for (let j = i + 1; j < columns.length; j++) {
      const { r } = pairCorrelation(columns[i], columns[j])
      if (r !== null && (!best || Math.abs(r) > Math.abs(best.r))) best = { a: columns[i].key, b: columns[j].key, r }
    }
  }
  return best
}

export type MatrixMove = 'up' | 'down' | 'left' | 'right' | 'first' | 'last'

/** 鍵盤在格子之間移動（row = y 欄、col = x 欄） */
export function matrixStep(n: number, row: number, col: number, move: MatrixMove): { row: number; col: number } {
  if (n <= 0) return { row: 0, col: 0 }
  const c = (v: number) => Math.min(n - 1, Math.max(0, v))
  if (move === 'up') return { row: c(row - 1), col }
  if (move === 'down') return { row: c(row + 1), col }
  if (move === 'left') return { row, col: c(col - 1) }
  if (move === 'right') return { row, col: c(col + 1) }
  if (move === 'first') return { row: 0, col: 0 }
  return { row: n - 1, col: n - 1 }
}
