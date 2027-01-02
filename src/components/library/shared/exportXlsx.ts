/**
 * exportXlsx — 把資料列匯出成 Excel 檔（欄位的寫法跟 exportCsv 一樣，見 exportData.ts）
 *
 * ```ts
 * await exportXlsx(rows, columns, '工單.xlsx', { sheetName: '工單' })
 * ```
 * 用 xlsx-js-style，按下匯出時才載入；標題列粗體、欄寬依內容估算（中文字算兩格）
 */
import { downloadBlob } from './download'
import { estimateColumnWidths, safeSheetName, toExportMatrix, withExt, type ExportColumn } from './exportData'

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
