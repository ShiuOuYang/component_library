/**
 * 圖表外框的資料表：每一欄怎麼寫、排序、複製用的內容
 */
import { formatAbsoluteTime } from '../../shared/relativeTime'
import type { CsvColumn } from './chartExport'
import { kpiDecimals } from './kpi'

export type DataRow = Record<string, unknown>

export interface ChartFrameColumn extends CsvColumn {
  /** 資料表裡的寫法；CSV 與複製仍用原始值 */
  format?: (value: unknown, row: DataRow) => string
}

export interface DataTableColumn {
  key: string
  title: string
  /** 整欄都是數字：靠右、先由大到小排 */
  numeric: boolean
  text: (row: DataRow) => string
}

export interface DataTableSort {
  key: string
  dir: 'asc' | 'desc'
}

const isBlank = (v: unknown): boolean => v === null || v === undefined || v === '' || (typeof v === 'number' && !Number.isFinite(v))

/** 欄位設定；不給時用第一列的欄位 */
const columnsOf = (rows: readonly DataRow[], columns?: readonly ChartFrameColumn[]): readonly ChartFrameColumn[] =>
  columns ?? Object.keys(rows[0] ?? {}).map((key) => ({ key }))

/**
 * 每一欄的標題與寫法
 * @description 數字照整欄最多的小數位數對齊；整欄都是 1900–2100 的整數當成年份，不加千分位（2,026 很怪）
 */
export function describeColumns(rows: readonly DataRow[], columns: readonly ChartFrameColumn[] | undefined, locale: string): DataTableColumn[] {
  return columnsOf(rows, columns).map(({ key, title, format }) => {
    const values = rows.map((r) => r[key]).filter((v) => !isBlank(v))
    const numeric = values.length > 0 && values.every((v) => typeof v === 'number')
    let write: (v: unknown) => string = String
    if (numeric) {
      const digits = (values as number[]).reduce((m, v) => Math.max(m, kpiDecimals(v)), 0)
      const years = (values as number[]).every((v) => Number.isInteger(v) && v >= 1900 && v <= 2100)
      const f = new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: !years })
      write = (v) => f.format(v as number)
    } else if (values.some((v) => v instanceof Date)) {
      // 整欄都在午夜：只有日期，不寫 00:00
      const dateOnly = values.every((v) => !(v instanceof Date) || (v.getHours() === 0 && v.getMinutes() === 0))
      write = (v) => (v instanceof Date ? formatAbsoluteTime(v, locale, dateOnly ? { dateStyle: 'medium' } : undefined) : String(v))
    }
    return {
      key,
      title: title ?? key,
      numeric,
      text: (row) => (format ? format(row[key], row) : isBlank(row[key]) ? '—' : write(row[key])),
    }
  })
}

/** 依一欄排序（不改原陣列）；沒有值的不論方向都排最後，同分維持原本的順序 */
export function sortRows<T extends DataRow>(rows: readonly T[], sort: DataTableSort, locale: string): T[] {
  const collator = new Intl.Collator(locale, { numeric: true })
  const sign = sort.dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const x = a[sort.key]
    const y = b[sort.key]
    if (isBlank(x) || isBlank(y)) return Number(isBlank(x)) - Number(isBlank(y))
    if (typeof x === 'number' && typeof y === 'number') return sign * (x - y)
    if (x instanceof Date && y instanceof Date) return sign * (x.getTime() - y.getTime())
    return sign * collator.compare(String(x), String(y))
  })
}

type Cell = string | number

/** 複製用：標題列 ＋ 原始值（貼到試算表還能計算） */
export function tableMatrix(rows: readonly DataRow[], columns?: readonly ChartFrameColumn[]): Cell[][] {
  const cols = columnsOf(rows, columns)
  const cell = (v: unknown): Cell => (isBlank(v) ? '' : typeof v === 'number' ? v : v instanceof Date ? v.toISOString() : String(v))
  return [cols.map((c) => c.title ?? c.key), ...rows.map((r) => cols.map((c) => cell(r[c.key])))]
}

const escapeHtml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** 複製用的 HTML 表格：貼到信件或文件時是表格，不是一行用 tab 隔開的字 */
export function matrixHtml(matrix: readonly (readonly Cell[])[]): string {
  const row = (cells: readonly Cell[], tag: 'th' | 'td') => `<tr>${cells.map((c) => `<${tag}>${escapeHtml(String(c))}</${tag}>`).join('')}</tr>`
  return `<table>${matrix.map((cells, i) => row(cells, i === 0 ? 'th' : 'td')).join('')}</table>`
}
