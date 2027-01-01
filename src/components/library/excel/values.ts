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

import { dateKind, formatSerial, MAX_SERIAL } from './formula/dates'
import type { CellResult } from './formula/formulaEngine'
import { formatNumber } from './formula/numberFormat'
import { readTyped } from './formula/typed'
import { cleanNumber } from './formula/value'
import { compareIgnoreCase } from '../shared/intl'

/** 是多少：數字，或打在格子裡算數字的（42、1,234、12.5%、2026/9/28，見 formula/typed.ts）；其他 → null */
export function asNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  return typeof v === 'string' ? (readTyped(v)?.n ?? null) : null
}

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
export function generalAlign(v: unknown, number: number | null = asNumber(v)): CellAlign {
  if (number !== null) return 'right'
  if (isErrorValue(v) || isBooleanValue(v)) return 'center'
  return 'left'
}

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

/** 套用數字、日期格式；非數字、看不懂的格式原樣回傳。資料裡的 0.30000000000000004 是 0.3 */
export function formatValue(v: string | number, fmt: string | undefined): string | number {
  const n = fmt ? asNumber(v) : null
  if (!fmt || n === null) return typeof v === 'number' && !Number.isInteger(v) ? cleanNumber(v) : v
  const kind = dateKind(fmt)
  if (!kind) return formatNumber(n, fmt) ?? v
  // 少了一個半小時是 -1:30；日期沒有負的
  if (kind === 'time' && n < 0) return `-${formatSerial(-n, fmt)}`
  return n < 0 || n >= MAX_SERIAL + 1 ? v : formatSerial(n, fmt)
}

/** 公式算出來的顯示什麼字：照那一格指定的格式，沒有指定的日期（=TODAY()、=A1+7）照日期。算出來是文字的（"5"）不套格式 */
export const resultText = ({ value, number, format }: CellResult): string | number => (number === null ? value : formatValue(value, format))

/** 排序時怎麼比：先看種類（升冪的順序），同一類再比大小。空白的是 null */
type SortKey = readonly [kind: number, by: number | string] | null

/**
 * 種類照 Excel：數字、日期 → 文字（不分大小寫）→ FALSE、TRUE → 錯誤值。
 *
 * 🔧 手打的日期、時間照先後：原本當成文字一個字一個字比，2026/10/1 排在 2026/2/1 前面
 */
export function sortKey(v: string | number): SortKey {
  if (v === '') return null
  const n = asNumber(v)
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
