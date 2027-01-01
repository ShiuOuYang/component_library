/**
 * 公式求值時的值與 Excel 的型別轉換規則。
 *
 * 公式內部的值有五種：數字、文字、布林、空白、錯誤，外加「範圍」（還沒展開的一塊儲存格）。
 * 每個運算子與函式該怎麼轉換型別都照 Excel：
 *   - "3"+1 = 4（數字文字在運算中轉成數字），"abc"+1 = #VALUE!
 *   - TRUE+1 = 2；空白在數字運算中是 0、在文字運算中是 ""
 *   - 錯誤會一路往外傳：#DIV/0! + 1 仍是 #DIV/0!
 */
import type { ErrorCode } from './parser'
import { dateKind } from './dates'
import { amountOf, half, readTyped } from './typed'

export class FormulaError {
  constructor(readonly code: ErrorCode) {}
}

/** 一格最多幾個字（Excel 的上限） */
export const MAX_TEXT = 32_767

/** 空白儲存格（與 "" 不同：=A1 在 A1 空白時是 0，=A1&"" 是 ""） */
export const BLANK = Symbol('blank')
export type Blank = typeof BLANK

/**
 * 有自己樣子的數字：手打的 2026/2/1、1,234、00123，和公式算出來的日期、時間。
 *
 * 拿去算、拿去比的是 `n`；沒有指定格式的格子照 `format` 顯示；接成文字（&、LEFT）照打的。
 */
export class Looked {
  /** 是哪一天、幾點或多久；其他的是 null */
  readonly kind: 'day' | 'time' | null
  /** 前面補 0 的編號（00123），照打的；不是的是 null */
  readonly code: string | null
  constructor(
    readonly n: number,
    readonly format: string,
    /** 手打的內容；公式算出來的沒有 */
    readonly typed?: string
  ) {
    this.kind = dateKind(format)
    this.code = typed !== undefined && /^0+$/.test(format) ? half(typed).trim() : null
  }
}

export type Scalar = number | string | boolean | Blank | FormulaError | Looked

/** 一塊儲存格；values 依列展開（rows × cols） */
export interface RangeValue {
  kind: 'range'
  rows: number
  cols: number
  /** 第 i 列、第 j 欄（皆從 0 起算）的值 */
  at: (i: number, j: number) => Scalar
}

export type Value = Scalar | RangeValue

export const err = (code: ErrorCode) => new FormulaError(code)

export function isError(v: unknown): v is FormulaError {
  return v instanceof FormulaError
}

export function isRange(v: Value): v is RangeValue {
  return typeof v === 'object' && v !== null && (v as RangeValue).kind === 'range'
}

/** 陣列包成範圍（INDEX、XLOOKUP 回傳一整欄時用） */
export function rangeOf(rows: number, cols: number, at: (i: number, j: number) => Scalar): RangeValue {
  return { kind: 'range', rows, cols, at }
}

/** 依列展開範圍內的所有值 */
export function* rangeItems(v: RangeValue): Generator<Scalar> {
  for (let i = 0; i < v.rows; i++) for (let j = 0; j < v.cols; j++) yield v.at(i, j)
}

/**
 * 範圍用在需要單一值的地方：1×1 取那一格，其他是 #VALUE!
 * （舊版 Excel 的行為；新版會「溢出」到鄰格，這個編輯器沒有溢出）
 */
export function toScalar(v: Value): Scalar {
  if (!isRange(v)) return v
  if (v.rows === 1 && v.cols === 1) return v.at(0, 0)
  return err('#VALUE!')
}

/** 是數字的話，多少；文字、布林、空白、錯誤是 null */
export function numberIn(v: Scalar): number | null {
  return typeof v === 'number' ? v : v instanceof Looked ? v.n : null
}

/** 轉成數字；轉不了回傳錯誤 */
export function toNumber(v: Scalar): number | FormulaError {
  if (typeof v === 'boolean') return v ? 1 : 0
  if (v === BLANK) return 0
  if (isError(v)) return v
  // 文字照打在格子裡的看：" 42 "、"1,234"、"5%"、日期（Excel：="2026-09-28"+7 = 46300）
  return numberIn(v) ?? amountOf(v as string) ?? err('#VALUE!')
}

/**
 * 數字轉成文字時的樣子（Excel「通用」格式）：最多 15 位有效數字。
 * 0.1+0.2 在 JavaScript 是 0.30000000000000004，Excel 顯示 0.3。
 */
export function cleanNumber(n: number): number {
  if (n === 0) return 0 // 去掉 -0
  return Number(n.toPrecision(15))
}

export function toText(v: Scalar): string | FormulaError {
  if (typeof v === 'string') return v
  if (typeof v === 'number') return String(cleanNumber(v))
  // 手打的照打的；公式算出來的日期跟 Excel 一樣是一個數字，要用 TEXT()
  if (v instanceof Looked) return v.typed ?? String(cleanNumber(v.n))
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'
  if (v === BLANK) return ''
  return v
}

export function toBoolean(v: Scalar): boolean | FormulaError {
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return v !== 0
  if (v === BLANK) return false
  if (isError(v)) return v
  if (v instanceof Looked) return v.n !== 0
  const upper = v.toUpperCase()
  if (upper === 'TRUE') return true
  if (upper === 'FALSE') return false
  return err('#VALUE!')
}

/** 可以比大小的：不是錯誤值 */
export type Comparable = Exclude<Scalar, FormulaError>

/**
 * 跟 other 比的時候是什麼。
 *   - 空白跟誰比就當成誰的「零值」：0、""、FALSE
 *   - 手打的跟文字比：=A1<"2026/3/1" 的文字也當成打在格子裡的；編號（00123）照打的比，"00123" 才對得到
 */
function sideOf(v: Comparable, other: Comparable): number | string | boolean {
  if (v === BLANK) return typeof other === 'string' ? '' : typeof other === 'boolean' ? false : 0
  if (v instanceof Looked) return typeof other === 'string' ? (v.code ?? v.n) : v.n
  if (typeof v !== 'string' || !(other instanceof Looked) || other.typed === undefined || other.code !== null) return v
  const typed = readTyped(v)
  return typed?.format ? typed.n : v
}

/** 同一種的比大小（文字不分大小寫）：負數 / 0 / 正數。數字跟文字這種不能比的是 null */
export function compareAlike(a: Comparable, b: Comparable): number | null {
  const x = sideOf(a, b)
  const y = sideOf(b, a)
  if (typeof x !== typeof y) return null
  if (typeof x !== 'string') return Number(x) - Number(y)
  const lx = x.toLowerCase()
  const ly = (y as string).toLowerCase()
  return lx < ly ? -1 : lx > ly ? 1 : 0
}

/** Excel 比較時的型別順位：數字 < 文字 < 布林 */
const typeRank = (v: Comparable): number => (typeof v === 'string' ? 1 : typeof v === 'boolean' ? 2 : 0)

/** Excel 的比較（=、<、> …）：不同種的不轉換，依「數字 < 文字 < 布林」（所以 "10">9 是 TRUE） */
export const compareValues = (a: Comparable, b: Comparable): number => compareAlike(a, b) ?? typeRank(a) - typeRank(b)

/**
 * 儲存格裡存的原始輸入 → 值。
 * 編輯器把使用者輸入存成字串，"42"、"1,234"、"2026/2/1" 要當數字、"TRUE" 要當布林、"#N/A" 要當錯誤值，
 * 與 Excel 輸入時的判斷相同。
 *
 * 🔧 原本只認得 42 這種：交期 2026/2/1 是文字，文字都比數字大，=IF(A1<TODAY(),"逾期","") 永遠不會是逾期
 */
export function literalValue(raw: string | number | undefined): Scalar {
  if (raw === undefined || raw === '') return BLANK
  if (typeof raw === 'number') return raw
  const typed = readTyped(raw)
  if (typed) return typed.format ? new Looked(typed.n, typed.format, raw) : typed.n
  const upper = raw.toUpperCase()
  if (upper === 'TRUE') return true
  if (upper === 'FALSE') return false
  if (/^#(NULL!|DIV\/0!|VALUE!|REF!|NAME\?|NUM!|N\/A)$/.test(upper)) return err(upper as FormulaError['code'])
  return raw
}
