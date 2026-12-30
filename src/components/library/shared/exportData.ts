/**
 * exportData — 把資料列匯出成 CSV / Excel 檔
 *
 * ChptExportMenu 用它寫檔，也可以單獨呼叫：
 * ```ts
 * const columns = [{ key: 'no', title: '工單' }, { key: 'qty', title: '數量' }, { key: 'due', title: '交期', value: (r) => fmt(r.due) }]
 * exportCsv(rows, columns, '工單.csv')
 * await exportXlsx(rows, columns, '工單.xlsx', { sheetName: '工單' })
 * ```
 * - 欄位順序與標題由 columns 決定；`value` 可自訂輸出（格式化日期、狀態代碼轉文字）
 * - CSV 加 UTF-8 BOM（Excel 開中文不亂碼），以 ' 開頭擋掉 =、+、@ 這類會被當成公式的字（CSV injection）
 * - Excel 用 xlsx-js-style，按下匯出時才動態載入；標題列粗體、欄寬依內容估算（中文字算兩格）
 */
import { csvBlob, type CsvColumn } from '../charts/utils/chartExport'
import { downloadBlob } from './download'

export interface ExportColumn<T = Record<string, unknown>> {
  /** 欄位鍵（沒給 value 時讀 row[key]） */
  key: string
  /** 標題；預設用 key */
  title?: string
  /** 自訂輸出值 */
  value?: (row: T) => unknown
  /** Excel 欄寬（字元數）；不給時依內容估算 */
  width?: number
}

/** 一列 → 依欄位取值 */
export function exportCell<T>(row: T, column: ExportColumn<T>): unknown {
  if (column.value) return column.value(row)
  return row && typeof row === 'object' ? (row as Record<string, unknown>)[column.key] : undefined
}

/** 資料列 → 二維陣列（第一列是標題），CSV / Excel 共用 */
export function toExportMatrix<T>(rows: readonly T[], columns: readonly ExportColumn<T>[]): unknown[][] {
  return [columns.map((c) => c.title ?? c.key), ...rows.map((r) => columns.map((c) => exportCell(r, c)))]
}

/** CSV Blob（含 BOM） */
export function exportCsvBlob<T>(rows: readonly T[], columns: readonly ExportColumn<T>[]): Blob {
  // 用欄位索引當鍵，避免標題重複或 key 相同但 value 不同時互相覆蓋
  const cols: CsvColumn[] = columns.map((c, i) => ({ key: String(i), title: c.title ?? c.key }))
  const records = rows.map((r) => Object.fromEntries(columns.map((c, i) => [String(i), exportCell(r, c)])))
  return csvBlob(records, cols)
}

export function exportCsv<T>(rows: readonly T[], columns: readonly ExportColumn<T>[], filename: string): void {
  downloadBlob(exportCsvBlob(rows, columns), withExt(filename, 'csv'))
}

/** 顯示寬度：中日韓全形字算 2 */
function displayWidth(value: unknown): number {
  if (value === null || value === undefined) return 0
  const s = value instanceof Date ? '0000-00-00 00:00' : String(value)
  let w = 0
  for (const ch of s) w += /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/.test(ch) ? 2 : 1
  return w
}

/** 欄寬（字元數）：取標題與前 200 列的最大寬度，限制在 6–60 */
export function estimateColumnWidths<T>(matrix: unknown[][], columns: readonly ExportColumn<T>[]): number[] {
  return columns.map((c, i) => {
    if (c.width) return c.width
    let w = 0
    for (let r = 0; r < Math.min(matrix.length, 201); r++) w = Math.max(w, displayWidth(matrix[r][i]))
    return Math.min(60, Math.max(6, w + 2))
  })
}

/** Excel 工作表名稱最多幾個字 @internal */
export const SHEET_NAME_MOST = 31

/** Excel 收得下的工作表名稱：最多 31 字，不能有 [ ] : * ? / \，頭尾不能是單引號。沒有一個字能用的是空字串 */
export function sheetNameFrom(text: string): string {
  return text.replace(/[[\]:*?/\\]/g, ' ').replace(/^[\s']+/, '').slice(0, SHEET_NAME_MOST).replace(/[\s']+$/, '')
}

/** 換成 Excel 收得下的工作表名稱；沒有一個字能用的是 Sheet1 */
export const safeSheetName = (name: string): string => sheetNameFrom(name) || 'Sheet1'

function withExt(filename: string, ext: string): string {
  return filename.toLowerCase().endsWith(`.${ext}`) ? filename : `${filename}.${ext}`
}

export type ExportScope = 'page' | 'all' | 'selected'

/** 自訂格式執行時拿到的資訊 */
export interface ExportRunContext {
  columns: ExportColumn<never>[]
  /** 不含副檔名 */
  filename: string
  scope: ExportScope
  signal: AbortSignal
}

/** ChptExportMenu 的自訂格式（例如列印、PDF、送到別的系統） */
export interface ExportFormatOption {
  value: string
  label: string
  icon?: string
  run: (rows: unknown[], context: ExportRunContext) => void | Promise<void>
}

/** ChptExportMenu 的 fetchAll 拿到的資訊 */
export interface ExportFetchContext {
  signal: AbortSignal
  /** 回報進度：已載入筆數（與總筆數，知道的話） */
  onProgress: (loaded: number, total?: number) => void
}

export interface ExportXlsxOptions {
  sheetName?: string
}

export async function exportXlsxBlob<T>(rows: readonly T[], columns: readonly ExportColumn<T>[], options: ExportXlsxOptions = {}): Promise<Blob> {
  const XLSX = await import('xlsx-js-style')
  const matrix = toExportMatrix(rows, columns)
  const sheet = XLSX.utils.aoa_to_sheet(matrix)
  sheet['!cols'] = estimateColumnWidths(matrix, columns).map((wch) => ({ wch }))
  columns.forEach((_, i) => {
    const cell = sheet[XLSX.utils.encode_cell({ r: 0, c: i })]
    if (cell) cell.s = { font: { bold: true }, fill: { fgColor: { rgb: 'F1F5F9' } }, border: { bottom: { style: 'thin', color: { rgb: 'CBD5E1' } } } }
  })
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, safeSheetName(options.sheetName ?? 'Sheet1'))
  const data = XLSX.write(book, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer
  return new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

export async function exportXlsx<T>(rows: readonly T[], columns: readonly ExportColumn<T>[], filename: string, options: ExportXlsxOptions = {}): Promise<void> {
  downloadBlob(await exportXlsxBlob(rows, columns, options), withExt(filename, 'xlsx'))
}
