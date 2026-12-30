/**
 * 儲存格值的型別判斷與顯示規則（Excel 的「通用」格式）
 *
 * 編輯器把使用者輸入的內容存成字串（"42"），公式的結果才是 number。
 * 凡是要依「這是不是數字」決定行為的地方 —— 顯示格式、對齊、匯出、
 * 自動填入 —— 都必須用同一套判斷，否則同一個 42 在不同地方被當成不同東西：
 *
 * ⚠️ 原本顯示格式只套在 typeof v === 'number' 上，於是
 *      手打 42 套「0.00」 → 顯示 42        （格式無效）
 *      公式 =40+2 套「0.00」→ 顯示 42.00
 *    兩者在使用者眼中是同一種東西。
 */

import { formatSerial, isDateFormat, MAX_SERIAL, parseDateText } from './formula/dates'
import { compareIgnoreCase, localeNumber } from '../shared/intl'

/** 看起來像數字的字串：前後不能有空白，允許正負號、小數與科學記號（與 Excel 輸入時的判斷一致） */
export const NUMERIC_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/

/** 數字或數字字串 → number；其他 → null */
export function asNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v === 'string' && NUMERIC_RE.test(v)) return Number(v)
  return null
}

/** 數字；手打的日期、時間（2026-09-28）在 Excel 裡也是數字，換成序號；其他 → null */
const serialOf = (v: unknown): number | null => asNumber(v) ?? (typeof v === 'string' ? parseDateText(v) : null)

/** Excel 的錯誤值 */
export const ERROR_VALUES = ['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A'] as const

export function isErrorValue(v: unknown): boolean {
  return typeof v === 'string' && (ERROR_VALUES as readonly string[]).includes(v)
}

export function isBooleanValue(v: unknown): boolean {
  return typeof v === 'string' && /^(TRUE|FALSE)$/i.test(v)
}

export type CellAlign = 'left' | 'center' | 'right'

/**
 * 沒有指定對齊時的對齊方式（Excel「通用」格式）：
 *   數字靠右、文字靠左、錯誤值與布林值置中。
 *
 * ⚠️ 原本一律靠左 —— 一欄金額全部貼左邊，位數對不齊，是一眼就看得出
 *    「這不是 Excel」的地方。
 */
export function generalAlign(v: unknown): CellAlign {
  if (serialOf(v) !== null) return 'right'
  if (isErrorValue(v) || isBooleanValue(v)) return 'center'
  return 'left'
}

/**
 * 公式最外層是日期函式時，沒有指定格式也顯示成日期（Excel 會自動幫這種儲存格套日期格式）。
 * ⚠️ 否則 =TODAY() 顯示成 46293，使用者以為壞掉了。
 */
const DATE_FORMULA = /^=\s*(TODAY|DATE|EDATE|EOMONTH|WORKDAY|DATEVALUE)\s*\(/i
const DATETIME_FORMULA = /^=\s*NOW\s*\(/i
const TIME_FORMULA = /^=\s*(TIME|TIMEVALUE)\s*\(/i

/**
 * 整條公式是不是「一個函式呼叫」：=DATE(2026,1,1) 是，=DATE(2026,1,1)-A1 不是
 * （後者是相差天數，不該顯示成日期）。字串裡的括號不算。
 */
export function isSingleCall(raw: string): boolean {
  const open = raw.indexOf('(')
  if (open < 0) return false
  let depth = 0
  let inString = false
  for (let i = open; i < raw.length; i++) {
    const ch = raw[i]
    if (ch === '"') inString = !inString
    if (inString) continue
    if (ch === '(') depth++
    else if (ch === ')') {
      depth--
      if (depth === 0) return raw.slice(i + 1).trim() === ''
    }
  }
  return false
}

export function impliedFormat(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !isSingleCall(raw)) return undefined
  if (DATE_FORMULA.test(raw)) return 'yyyy-mm-dd'
  if (DATETIME_FORMULA.test(raw)) return 'yyyy-mm-dd hh:mm'
  if (TIME_FORMULA.test(raw)) return 'hh:mm'
  return undefined
}

/** 套用數字格式；非數字原樣回傳 */
export function formatValue(v: string | number, fmt: string | undefined): string | number {
  if (!fmt) return v
  // 日期格式：數字（序號）或手打的日期文字都能套
  if (isDateFormat(fmt)) {
    const serial = serialOf(v)
    if (serial === null || serial < 0 || serial > MAX_SERIAL + 1) return v
    return formatSerial(serial, fmt)
  }
  const n = asNumber(v)
  if (n === null) return v
  switch (fmt) {
    case '0':
      return Math.round(n).toString()
    case '0.0':
      return n.toFixed(1)
    case '0.00':
      return n.toFixed(2)
    case '#,##0':
      return Math.round(n).toLocaleString('en-US')
    case '#,##0.00':
      return localeNumber(n, 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    case '0%':
      return (n * 100).toFixed(0) + '%'
    case '0.00%':
      return (n * 100).toFixed(2) + '%'
    default:
      return v
  }
}

/** 排序時怎麼比：先看種類（升冪的順序），同一類再比大小。空白的是 null */
type SortKey = readonly [kind: number, by: number | string] | null

/**
 * 種類照 Excel：數字、日期 → 文字（不分大小寫）→ FALSE、TRUE → 錯誤值。
 *
 * 🔧 手打的日期、時間照先後：原本當成文字一個字一個字比，2026/10/1 排在 2026/2/1 前面
 */
export function sortKey(v: string | number): SortKey {
  if (v === '') return null
  const n = serialOf(v)
  if (n !== null) return [0, n]
  if (isErrorValue(v)) return [3, 0]
  if (isBooleanValue(v)) return [2, Number(/^true$/i.test(String(v)))]
  return [1, String(v)]
}

/**
 * ⚠️ 空白不論升冪、降冪都在最後面。原本用 Number(a) - Number(b)，而 Number('') 是 0，
 *    空白格排在正數與負數之間
 */
export function compareKeys(a: SortKey, b: SortKey, direction: 'asc' | 'desc'): number {
  if (!a || !b) return Number(!a) - Number(!b)
  const order = a[0] - b[0] || (typeof a[1] === 'number' ? a[1] - Number(b[1]) : compareIgnoreCase(a[1], String(b[1])))
  return direction === 'desc' ? -order : order
}
