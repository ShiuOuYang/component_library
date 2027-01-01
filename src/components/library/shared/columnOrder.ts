import { compareLoose } from './intl'

/**
 * columnOrder — 表格的一欄怎麼排先後，照看到的內容
 *
 * API 給的多半是文字：'2026/2/1'、'1,234'、'12.5%'、'20260901-003'。先看整欄是什麼，再決定怎麼比：
 *   - 數字：看得懂千分位、百分比、貨幣和後面的單位（3.5mm）
 *   - 日期：看得懂 2026/2/1、2026-02-01 08:30、ISO 的寫法
 *   - 其他的是文字：裡面的數字照大小，SMT-2 在 SMT-10 前面，同一天的單號照流水號
 * 沒有資料的（空白、—、N/A）不管哪個方向都排最後。
 *
 * ⚠️ 原本拿 `parseFloat` 判斷是不是數字，'2026/2/1' 和 '2026/10/1' 都是 2026：日期欄按了排序跟沒按一樣，
 *    '1,234' 是 1，同一天的單號也分不出先後。
 * @internal
 */

export type OrderType = 'number' | 'date' | 'string'
export type OrderDirection = 'asc' | 'desc'

/** 幾位數以上算不準，照文字比（條碼） */
const MAX_DIGITS = 15
const NUMBER = /^([-+]?)\s*(?:[A-Z]{0,3}[$¥€£₩])?\s*([-+]?)(\d+(?:,\d{3})*(?:\.\d+)?|\.\d+)(?:e([-+]?\d{1,3}))?\s*(\D*)$/i
/** 會計的負數：(1,234)、(NT$500)。(1) 這種多半是編號 */
const IN_PARENS = /^\((?=.*[,.$¥€£₩])(.+)\)$/
const DATE = /^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2})(\.\d+)?)?\s*(Z|[-+]\d{2}:?\d{2})?)?$/i
/** 月份寫英文的（Oct 1, 2026）交給瀏覽器認。不能什麼都交給它：Chrome 把 'SMT-10' 也當成十月 */
const MONTH_NAME = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b.*\b\d{4}\b/i
/** 沒有資料時常見的寫法 */
const PLACEHOLDER = /^(?:[-\u2013\u2014\u2212_/.\u2026]+|n\/?a)$/i

/** 全形的數字、符號改成半形 */
const half = (text: string): string => text.replace(/[\uff01-\uff5e]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).trim()

/** 有沒有資料 */
export function isNothing(value: unknown): boolean {
  return value === null || value === undefined || value === '' || (typeof value === 'number' && Number.isNaN(value)) || (typeof value === 'string' && value.trim() === '')
}

/** 是數字的話：多少、後面的單位 */
export function readNumber(value: unknown): { n: number; unit: string } | null {
  if (typeof value === 'number') return { n: value, unit: '' }
  if (typeof value !== 'string') return null
  const text = half(value)
  const inner = IN_PARENS.exec(text)?.[1]
  const m = NUMBER.exec(inner ?? text)
  if (!m || (m[1] && m[2]) || m[3].replace(/\D/g, '').length > MAX_DIGITS) return null
  const size = Number(m[3].replace(/,/g, '')) * 10 ** Number(m[4] ?? 0)
  return { n: inner || `${m[1]}${m[2]}` === '-' ? -size : size, unit: m[5].trim() }
}

/** 瀏覽器認得的時間點 */
function parsed(value: string | number): number | null {
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? null : time
}

/** 是日期的話：時間點 */
export function readDate(value: unknown): number | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.getTime()
  if (typeof value !== 'string') return null
  const text = half(value)
  const m = DATE.exec(text)
  if (!m) return MONTH_NAME.test(text) ? parsed(text) : null
  const [year, month, day, hour, minute, second] = [m[1], m[3], m[4], m[5], m[6], m[7]].map((part) => Number(part ?? 0))
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const ms = Number(m[8] ?? 0) * 1000
  if (!m[9]) return new Date(year, month - 1, day, hour, minute, second, ms).getTime()
  const zone = m[9].toUpperCase() === 'Z' ? 0 : Number(`${m[9][0]}1`) * (Number(m[9].slice(1, 3)) * 60 + Number(m[9].slice(-2)))
  return Date.UTC(year, month - 1, day, hour, minute - zone, second, ms)
}

/** 有沒有數字在裡面：沒有的（—、N/A、未定）不影響整欄是什麼 */
const hasDigit = (value: unknown): boolean => typeof value === 'number' || value instanceof Date || /\d/.test(half(String(value)))

/** 這一欄是什麼 */
export function orderTypeOf(values: Iterable<unknown>): OrderType {
  let [numbers, dates, unit] = [true, true, '']
  let some = false
  for (const value of values) {
    if (isNothing(value) || !hasDigit(value)) continue
    some = true
    dates &&= readDate(value) !== null
    if (numbers) {
      const read = readNumber(value)
      numbers = !!read && (!read.unit || !unit || read.unit === unit)
      unit ||= read?.unit ?? ''
    }
    if (!numbers && !dates) return 'string'
  }
  return !some ? 'string' : dates ? 'date' : 'number'
}

/** 一個值排在哪裡：先比第幾類（有資料的、看不懂的、空白的），再比大小 */
export type OrderKey = readonly [group: 0 | 1 | 2, by: number | string]

/** 欄位自己指定種類的，寫法不在上面的也盡量認：10/1/2026 是日期、12/20 照 12 */
function readLoosely(value: unknown, type: OrderType): number | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  if (type === 'date') return parsed(value)
  const n = parseFloat(half(String(value)))
  return Number.isNaN(n) ? null : n
}

/** `told`：種類是欄位自己指定的 */
export function orderKey(value: unknown, type: OrderType, told = false): OrderKey {
  if (isNothing(value) || (typeof value === 'string' && PLACEHOLDER.test(value.trim()))) return [2, '']
  if (type === 'string') return [0, String(value)]
  const by = (type === 'number' ? readNumber(value)?.n : readDate(value)) ?? (told ? readLoosely(value, type) : null)
  return by === null ? [1, String(value)] : [0, by]
}

/** 沒有資料的、看不懂的不管哪個方向都在後面 */
export function compareKeys(a: OrderKey, b: OrderKey, direction: OrderDirection): number {
  if (a[0] !== b[0]) return a[0] - b[0]
  const by = typeof a[1] === 'number' && typeof b[1] === 'number' ? Math.sign(a[1] - b[1]) : compareLoose(String(a[1]), String(b[1]))
  return direction === 'desc' && a[0] === 0 ? -by : by
}
