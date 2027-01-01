/**
 * 每一格存進 .xlsx 檔案是什麼：是多少、什麼格式，公式怎麼寫。
 *
 * Excel 打開檔案會自己再算一次，用的是檔案裡的數字，而手打的 2026/2/1 在檔案裡是 46054 加上日期格式。
 * 所以這裡照檔案裡的每一格也算一遍，跟畫面上不一樣的公式換一種寫法（見 formula/forExcel.ts）。
 */
import { overlaps, parseRef, type CellPos, type CellRange } from './formula/cellRef'
import { dateKind } from './formula/dates'
import { refsIn } from './formula/draft'
import { excelNames, excelValues } from './formula/forExcel'
import { createResults, evaluateCell, formulaResult, type CellResult, type EvaluateOptions } from './formula/formulaEngine'
import { isLongCode, plainFormat, readTyped, typedFormat } from './formula/typed'
import { cleanNumber } from './formula/value'
import { formatValue, isBooleanValue, isErrorValue, resultText } from './values'

/** 編輯器的一張工作表 */
interface SourceSheet {
  name: string
  cells: Record<string, { raw?: string | number; style?: { numFmt?: string } }>
}

/** 檔案裡的一格 */
export interface StoredCell {
  /** 是多少；公式是算好的結果 */
  raw: string | number
  /** 是文字。沒有的話，TRUE 是布林、#N/A 是錯誤值 */
  text?: boolean
  /** 空的是沒有指定格式 */
  style: { numFmt: string }
  /** 檔案裡的公式，不含前面的 = */
  formula?: string
  /** 畫面上看到的字 */
  shown: string
}

export interface StoredSheet {
  cells: Record<string, StoredCell>
}

/** 一格裡的公式 */
interface Formula {
  /** 在第幾張工作表的哪一格 */
  at: number
  pos: CellPos
  cell: StoredCell
  body: string
  /** 畫面上算出來的 */
  seen: CellResult
  /** 怎麼寫，照檔案裡的算才跟畫面一樣；都不一樣的是 null */
  written: string | null
}

const numberCell = (raw: number, numFmt: string, shown: string): StoredCell => ({ raw, style: { numFmt }, shown })
/** 前面補 0 的編號。05 這種月、日不是 */
const isPadded = (format: string): boolean => /^0{3,}$/.test(format)
/** 在 Excel 裡按 F2 再按 Enter，會被重新讀成數字、日期、公式的文字（00123、12E4、3/4、=1+），要套「文字」格式 */
const isReread = (text: string): boolean => /^=|^\d+e\d+$/i.test(text) || (/\d/.test(text) && /^[\s\d.,:/()+%-]+$/.test(text))
const textCell = (raw: string, numFmt = isReread(raw) ? '@' : ''): StoredCell => ({ raw, text: true, style: { numFmt }, shown: raw })

/** 手打的、資料裡的一格。編號（00123、條碼）是文字，其他的數字、日期是數字加上格式。有指定格式的照指定的 */
function typedCell(raw: string | number, own: string): StoredCell {
  const shown = String(formatValue(raw, own))
  if (typeof raw === 'number') return Number.isFinite(raw) && (own || !isLongCode(shown)) ? numberCell(raw, own || plainFormat(raw), shown) : textCell(shown)
  const typed = readTyped(raw)
  if (typed && (own || !isPadded(typed.format))) return numberCell(typed.n, own || typedFormat(raw, typed), shown)
  const upper = raw.toUpperCase()
  if (isBooleanValue(upper) || isErrorValue(upper)) return { raw: upper, style: { numFmt: own }, shown }
  return textCell(raw, own || undefined)
}

/** 公式算出來的一格 */
function resultCell(result: CellResult, own: string): StoredCell {
  const { value, number, format } = result
  const shown = String(resultText(result))
  if (number === null) return { raw: value, text: !isBooleanValue(value) && !isErrorValue(value), style: { numFmt: own }, shown }
  if (typeof value === 'string') {
    // 直接帶過來的（=A1）照打的那一格；A1 有指定格式的照指定的
    const typed = readTyped(value)!
    const given = own || (format === typed.format ? '' : format)
    const look = given || typedFormat(value, typed)
    return isPadded(typed.format) && !given ? { raw: value, text: true, style: { numFmt: look }, shown } : numberCell(number, look, shown)
  }
  const look = format || plainFormat(number)
  // Excel 沒有負的時間，會是一整格的 #：負的時候照數字
  return numberCell(number, dateKind(look) && number < 0 ? `${look};-General` : look, shown)
}

/** 手打的另一種存法：日期存成文字（看到什麼就是什麼），編號存成數字。沒有的是 null */
function otherWay(raw: string | number, own: string): StoredCell | null {
  const typed = typeof raw === 'string' ? readTyped(raw) : null
  // 打 46054 再套日期格式的是一般的數字，畫面上有加進去
  if (!typed?.format) return null
  if (dateKind(own || typed.format) === 'day') return textCell(String(formatValue(raw, own)))
  if (own || !/^0+$/.test(typed.format)) return null
  return isPadded(typed.format) ? numberCell(typed.n, typed.format, String(raw)) : textCell(String(raw))
}

/** 15 位以內一樣就算一樣：加的先後不同，最後一兩位會差一點 */
const isSame = (a: CellResult | null, b: CellResult): boolean =>
  !!a && (String(a.value) === String(b.value) || (a.number !== null && b.number !== null && cleanNumber(a.number) === cleanNumber(b.number)))

/** 每張工作表的每一格在檔案裡是什麼。`formulas`：有沒有在算公式 */
export function storeCells(sheets: readonly SourceSheet[], formulas: boolean): StoredSheet[] {
  const files: StoredSheet[] = sheets.map(() => ({ cells: {} }))
  const indexOf = (name: string): number => sheets.findIndex((sheet) => sheet.name.toLowerCase() === name.toLowerCase())
  // 兩邊的 NOW() 是同一個時候
  const now = new Date()
  const onScreen: EvaluateOptions = { resolveSheet: (name) => sheets[indexOf(name)], results: createResults(), now }
  const inFile: EvaluateOptions = { resolveSheet: (name) => files[indexOf(name)], results: createResults(), now }

  const all: Formula[] = []
  sheets.forEach((sheet, at) => {
    for (const key in sheet.cells) {
      const { raw, style } = sheet.cells[key]
      if (raw === undefined || raw === '') continue
      const own = style?.numFmt ?? ''
      const isFormula = formulas && typeof raw === 'string' && raw.startsWith('=')
      const pos = parseRef(key)
      const seen = isFormula ? evaluateCell(sheet, pos.r, pos.c, onScreen) : null
      // 寫錯的公式（=1+）照畫面上的是文字。寫成公式的話，Excel 打開時說檔案有問題
      const cell = seen ? resultCell(seen, own) : typedCell(raw, own)
      files[at].cells[key] = cell
      if (seen) all.push({ at, pos, cell, body: String(raw).slice(1), seen, written: null })
    }
  })

  function write({ at, pos, body, seen }: Formula): string | null {
    const kept = (part: string) => formulaResult(part, files[at], { ...inFile, at: pos })
    if (isSame(kept(body), seen)) return body
    const other = excelValues(body, (part) => {
      const on = formulaResult(part, sheets[at], { ...onScreen, at: pos })
      const typed = typeof on?.value === 'string' && on.number !== null ? on.value : ''
      return typed && String(kept(part)?.value) !== typed ? typedFormat(typed, readTyped(typed)!) : ''
    })
    return isSame(kept(other), seen) ? other : null
  }

  all.forEach((one) => (one.written = write(one)))
  swapCells(all.filter((one) => one.written === null))

  /**
   * 怎麼寫都不一樣的：把它用到的格子換一種存法試試看。一欄一欄試，跟畫面不一樣的公式變少了才換：
   *   - =MAX(A:A)+1，A 欄是 00123 這種編號：文字不會算進去，要存成數字
   *   - =SUM(B:B)，B1 是當標題的 2026/2/1：存成日期的話 Excel 會加上 46054，要存成文字
   *   - 標題是日期、下面是編號：兩種都要換
   */
  function swapCells(failed: Formula[]): void {
    if (!failed.length) return
    const blocks = new Map(all.map((one) => [one, refsIn(`=${one.body}`).map(({ sheet, range }) => ({ at: sheet === null ? one.at : indexOf(sheet), range }))]))
    const uses = (one: Formula, at: number, range: CellRange): boolean => blocks.get(one)!.some((block) => block.at === at && overlaps(block.range, range))

    const columns = new Map<string, { at: number; range: CellRange; cells: { key: string; other: StoredCell }[] }>()
    sheets.forEach((sheet, at) => {
      for (const key in sheet.cells) {
        const { raw = '', style } = sheet.cells[key]
        const other = otherWay(raw, style?.numFmt ?? '')
        const { r, c } = parseRef(key)
        const spot = { rs: r, re: r, cs: c, ce: c }
        if (!other || !failed.some((one) => uses(one, at, spot))) continue
        const name = `${at}!${c}`
        const column = columns.get(name) ?? { at, range: spot, cells: [] }
        columns.set(name, column)
        column.range = { ...spot, rs: Math.min(column.range.rs, r), re: Math.max(column.range.re, r) }
        column.cells.push({ key, other })
      }
    })

    for (const { at, range, cells } of columns.values()) {
      const file = files[at].cells
      const touched = all.filter((one) => uses(one, at, range))
      const kinds = [true, undefined].map((text) => cells.filter(({ other }) => other.text === text)).filter((some) => some.length)
      for (const some of kinds.length > 1 ? [...kinds, cells] : kinds) {
        const wrong = touched.filter((one) => one.written === null).length
        if (!wrong) break
        const before = some.map(({ key }) => file[key])
        const put = (next: StoredCell[]) => {
          some.forEach(({ key }, i) => (file[key] = next[i]))
          // 算過的是換之前的
          inFile.results = createResults()
        }
        put(some.map(({ other }) => other))
        const next = touched.map(write)
        if (next.filter((one) => one === null).length < wrong) touched.forEach((one, i) => (one.written = next[i]))
        else put(before)
      }
    }
  }

  for (const { at, pos, cell, body, written } of all) {
    cell.formula = excelNames(written ?? body, {
      hasSheet: (name) => indexOf(name) >= 0,
      isLong: (part) => isLongCode(String(formulaResult(part, files[at], { ...inFile, at: pos })?.value)),
    })
  }
  return files
}
