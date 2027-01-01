/**
 * 把編輯器的工作表轉成 SheetJS 的 WorkBook（純函式，不碰 DOM）。
 *
 * 檔案裡的要跟畫面上的一樣，在 Excel 裡重新計算之後（打開檔案就會）也一樣。
 * 每一格是多少、什麼格式、公式怎麼寫在 stored.ts。
 *
 * ⚠️ 原本的匯出有這些問題（都在真實的 Excel 檔案上驗證過）：
 *
 *   1. 公式全部遺失 —— 寫出的是計算後的值。=SUM(A1:A3) 在 Excel 裡
 *      打開變成寫死的 6，改了 A1 也不會重算。
 *
 *   2. 手打的 42、1,234、2026/2/1 被寫成文字 —— 在 Excel 裡是
 *      「以文字形式儲存的數字」（左上角綠色三角形），SUM 會略過它。
 *
 *   3. 條碼、00123 被寫成數字 —— 變成 1.23457E+17、123。
 *
 *   4. 整個網格都寫出去 —— 只填了 A1:A4，!ref 卻是 A1:Z25，
 *      每個空格都是一個空字串儲存格。在 Excel 裡 Ctrl+End 跳到 Z25、
 *      COUNTA 會把它們算進去。
 */
// 只用型別：真正的 xlsx-js-style（約 640 KB）在按下匯出時才由呼叫端動態載入
import type * as XLSX from 'xlsx-js-style'
import { textWidth } from '../shared/textClip'
import type { TextMeter } from '../shared/useTextMeter'
import { CELL_GAP, COL_WIDTH } from './editor/grid'
import { cellRef, parseRef } from './formula/cellRef'
import { storeCells, type StoredCell, type StoredSheet } from './stored'

export interface ExportCellStyle {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  color?: string
  bg?: string
  align?: 'left' | 'center' | 'right'
  numFmt?: string
}

export interface ExportSheet {
  name: string
  cells: Record<string, { raw?: string | number; style?: ExportCellStyle }>
  colWidths: Record<number, number>
  rowHeights: Record<number, number>
  merges: Record<string, { r: number; c: number; rows: number; cols: number }>
}

/**
 * Excel 內部的錯誤碼（SheetJS 用同一組數字）。
 * 寫成 t:'e' 才會在 Excel 裡顯示成真正的錯誤值，而不是一段文字。
 */
const ERROR_CODES: Record<string, number> = {
  '#NULL!': 0x00,
  '#DIV/0!': 0x07,
  '#VALUE!': 0x0f,
  '#REF!': 0x17,
  '#NAME?': 0x1d,
  '#NUM!': 0x24,
  '#N/A': 0x2a,
}

function cellObject({ raw, text, formula }: StoredCell): XLSX.CellObject {
  const f = formula === undefined ? {} : { f: formula }
  if (typeof raw === 'number') return { t: 'n', v: raw, ...f }
  // 引擎還不認得的函式：不寫算好的值，讓 Excel 打開時自己算
  if (formula !== undefined && raw === '#NAME?') return { t: 's', v: '', ...f }
  if (!text && raw in ERROR_CODES) return { t: 'e', v: ERROR_CODES[raw], w: raw, ...f }
  if (!text) return { t: 'b', v: raw === 'TRUE', ...f }
  return { t: 's', v: raw, ...f }
}

const rgb = (color: string) => ({ rgb: color.replace('#', '') })

/** 沒有要指定的是 undefined */
function styleObject({ bold, italic, underline, color, bg, align }: ExportCellStyle, numFmt: string): XLSX.CellStyle | undefined {
  const style: Record<string, unknown> = {}
  if (bold || italic || underline || color) style.font = { bold, italic, underline, color: color && rgb(color) }
  if (bg) style.fill = { patternType: 'solid', fgColor: rgb(bg) }
  if (align) style.alignment = { horizontal: align }
  // 只有 0 的格式（00000）會被 SheetJS 當成格式的編號：寫成正、負兩段
  if (numFmt) style.numFmt = /^0{2,}$/.test(numFmt) ? `${numFmt};-${numFmt}` : numFmt
  return Object.keys(style).length ? style : undefined
}

/** Excel 預設的字型（Calibri 11）一個數字 7px，欄寬以它為單位；最寬 255 個字 */
const DIGIT = 7
const MAX_WIDTH = 255
/** 格子左右的留白至少要多寬，數字才不會變成一整格的 # */
const NUMBER_GAP = 5

/**
 * 每一欄多寬（px）。跟畫面上一樣：沒有調過寬度的照最寬的內容，至少 80。
 *
 * ⚠️ 原本沒有調過的不寫，Excel 用預設的 64px：日期、金額都是 ########。
 *    調得比數字還窄的，畫面上只是切掉一點，在 Excel 裡一樣是 ####，所以寬到放得下
 */
function widthsOf({ cells, colWidths, merges }: ExportSheet, stored: StoredSheet, meter: TextMeter): number[] {
  const widths: number[] = []
  const widen = (c: number, px: number) => (widths[c] = Math.max(widths[c] ?? colWidths[c] ?? COL_WIDTH, px))
  for (const c in colWidths) widen(Number(c), 0)
  for (const key in stored.cells) {
    const { c } = parseRef(key)
    const { raw, shown } = stored.cells[key]
    const width = merges[key]?.cols > 1 ? 0 : meter(shown, cells[key].style?.bold)
    widen(c, colWidths[c] ? (typeof raw === 'number' ? width + NUMBER_GAP : 0) : width + CELL_GAP)
  }
  return widths
}

/**
 * 工作表 → SheetJS WorkSheet。
 * 只寫有內容或有格式的儲存格；!ref 依實際使用範圍計算。
 */
function worksheet(sheet: ExportSheet, stored: StoredSheet, meter: TextMeter): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {}
  let maxR = 0
  let maxC = 0
  const extend = (r: number, c: number) => {
    if (r > maxR) maxR = r
    if (c > maxC) maxC = c
  }

  for (const key in sheet.cells) {
    const cell = stored.cells[key]
    const style = styleObject(sheet.cells[key].style ?? {}, cell?.style.numFmt ?? sheet.cells[key].style?.numFmt ?? '')
    if (!cell && !style) continue

    const { r, c } = parseRef(key)
    const out: XLSX.CellObject = cell ? cellObject(cell) : { t: 'z' }
    if (style) out.s = style
    ws[cellRef(r, c)] = out
    extend(r, c)
  }

  const merges = Object.values(sheet.merges)
  for (const m of merges) extend(m.r + m.rows - 1, m.c + m.cols - 1)
  if (merges.length) {
    ws['!merges'] = merges.map((m) => ({
      s: { r: m.r - 1, c: m.c - 1 },
      e: { r: m.r + m.rows - 2, c: m.c + m.cols - 2 },
    }))
  }

  ws['!ref'] = maxR && maxC ? `A1:${cellRef(maxR, maxC)}` : 'A1'

  const widths = widthsOf(sheet, stored, meter)
  ws['!cols'] = Array.from({ length: Math.max(maxC, widths.length - 1) }, (_, i) => ({ width: Math.min(MAX_WIDTH, (widths[i + 1] ?? COL_WIDTH) / DIGIT) }))

  // 列高：檔案裡的單位是點（1px = 0.75 點）。🔧 原本給 SheetJS 的是 hpx，它沒有換算，在 Excel 裡高了三分之一
  const heightRows = Object.keys(sheet.rowHeights).map(Number)
  if (heightRows.length) {
    const rows: XLSX.RowInfo[] = []
    for (const r of heightRows) rows[r - 1] = { hpt: sheet.rowHeights[r] * 0.75 }
    ws['!rows'] = rows
  }

  return ws
}

/**
 * 多張工作表 → WorkBook。
 *
 * `enableFormula`：有沒有在算公式；`meter`：量文字多寬（見 useTextMeter），沒有給的用估的
 */
export function buildWorkbook(sheets: readonly ExportSheet[], enableFormula = true, meter: TextMeter = (text) => textWidth(text, 14)): XLSX.WorkBook {
  // 等同 XLSX.utils.book_new() + book_append_sheet()；自己組物件，這個模組就不必在執行期載入 xlsx
  const wb: XLSX.WorkBook = { SheetNames: [], Sheets: {} }
  const stored = storeCells(sheets, enableFormula)
  sheets.forEach((sheet, i) => {
    wb.SheetNames.push(sheet.name)
    wb.Sheets[sheet.name] = worksheet(sheet, stored[i], meter)
  })
  return wb
}
