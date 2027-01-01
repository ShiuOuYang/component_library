/**
 * 手打的、貼上的內容是多少：1,234、12.5%、NT$500、2026/2/1、8:30 跟 Excel 一樣都是數字。
 *
 * 存的照打的不動，這裡只看「是多少、算出來的要照什麼樣子顯示」。公式、對齊、排序、加總、填滿都問這裡。
 */
import { readDate } from './dates'

export interface Typed {
  n: number
  /** 照這個格式顯示，跟打的一樣；沒有特別樣子的（42、1.50）是空的 */
  format: string
}

/** 全形的英數字、標點和半形的差多少 */
const WIDE = 0xfee0

/** 全形的換成半形、彎引號換成直的：開著中文輸入法打的括號、逗號、等號。一個字換一個字，位置不變 */
export function half(text: string): string {
  return text.replace(/[\u201c\u201d\u3000\uff01-\uff5e]/g, (ch) => {
    if (ch === '\u3000') return ' '
    return ch < '\u3000' ? '"' : String.fromCharCode(ch.charCodeAt(0) - WIDE)
  })
}

/** 沒有別的東西的數字：42、-3.5、.5、1E-5 */
const PLAIN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i

/** 貨幣符號。全形的 ￥￡￦ 不在一般的全形字裡，另外認 */
const MONEY = String.raw`(?:NT\$|US\$|HK\$|[$\u20ac\u00a5\uffe5\u00a3\uffe1\u20a9\uffe6])`
/** 有千分位、貨幣符號、百分比的：-1,234.5、NT$ 500、$-20、12.5% */
const DRESSED = new RegExp(String.raw`^([+-]?)(${MONEY})?\s*([+-]?)([1-9]\d{0,2}(?:,\d{3})+|\d+)?(?:\.(\d*))?\s*(%?)$`, 'i')

/** 可能是數字的第一個字。其他的（多半是文字）不用再看 */
const STARTS = /^[\s\d+\-.($\u2212\u20ac\u00a5\uffe5\u00a3\uffe1\u20a9\uffe6\u3000\uff01-\uff5enuh]/i

/** 超過 15 位的數字：電腦存不下最後幾位，條碼會變成別的 */
export const isLongCode = (text: string): boolean => /^\d{16,}$/.test(text.replace(/^0+/, ''))
/** 號碼，不是數量：條碼、12E4 這種批號（不是 120000）。1E5 是數字 */
const isCode = (text: string): boolean => isLongCode(text) || /^\d{2,}e\d+$/i.test(text)

function readNumber(text: string): Typed | null {
  if (PLAIN.test(text)) {
    const n = Number(text)
    // 前面補 0 的（00123）照補到幾位顯示
    return Number.isFinite(n) && !isCode(text) ? { n, format: /^0\d+$/.test(text) ? '0'.repeat(text.length) : '' } : null
  }
  // 括號是負數。(1)、(100) 是編號、晶向，要有千分位、小數點、貨幣符號才算
  const inner = /^\((.*[,.$\u20ac\u00a5\uffe5\u00a3\uffe1\u20a9\uffe6].*)\)$/.exec(text)?.[1]
  const m = DRESSED.exec(inner?.trim() ?? text)
  if (!m) return null
  const [, before, money = '', after, whole = '', decimals = '', percent] = m
  if (!(whole + decimals) || (before && after) || (inner !== undefined && before + after) || (money && percent)) return null
  // 12.3% 寫成 12.3e-2 再讀：先讀再除以 100 會多出 0.12300000000000001 的尾巴
  const size = Number(`${whole.replace(/,/g, '')}.${decimals}${percent && 'e-2'}`)
  // 沒打千分位的（NT$5000）照沒打的；不到一千的看不出來，算有
  const digits = whole.includes(',') || (money && size < 1000) ? '#,##0' : '0'
  const format = (money && `"${money}"`) + digits + (decimals && `.${'0'.repeat(decimals.length)}`) + percent
  return { n: inner !== undefined || before + after === '-' ? -size : size, format }
}

const tidy = (raw: string): string => half(raw).replace(/\u2212/g, '-').trim()

/** ✅ 讀過的：=COUNTIF(A:A,A2) 往下拉 2,000 列，每一格會讀 2,000 次 */
const known = new Map<string, Readonly<Typed> | null>()
const MOST_KNOWN = 20_000

/** 打的是多少；不是數字、日期的是 null */
export function readTyped(raw: string): Readonly<Typed> | null {
  if (!STARTS.test(raw)) return null
  const before = known.get(raw)
  if (before !== undefined) return before
  const text = tidy(raw)
  const typed = readNumber(text) ?? readDate(text)
  if (known.size >= MOST_KNOWN) known.clear()
  known.set(raw, typed)
  return typed
}

/** 硬要拿去算的時候是多少：條碼、批號也算得出來，只是條碼的最後幾位不準（跟 Excel 一樣）。不是數字的是 null */
export function amountOf(raw: string): number | null {
  const typed = readTyped(raw)
  if (typed) return typed.n
  const text = tidy(raw)
  const n = isCode(text) ? Number(text) : NaN
  return Number.isFinite(n) ? n : null
}

const zeros = (digits: string | undefined): string => '0'.repeat(digits?.length ?? 0)
const withPlaces = (whole: string, decimals: string | undefined): string => whole + (decimals ? `.${zeros(decimals)}` : '')

/** Excel 沒有指定格式的格子（「通用」格式）最多顯示 11 個字，太小的寫成 1E-05。這樣寫的看起來會不會一樣 */
const asGeneral = (text: string, n: number): boolean => String(n) === text && text.replace('-', '').length <= 11 && (n === 0 || Math.abs(n) >= 1e-4)

/**
 * 在 Excel 裡要用什麼格式，看起來才跟打的一樣；不用指定的（42、3.14）是空的。
 * 跟 `Typed.format` 不同：那是算出來的結果用的，這裡還有只屬於那一格的：1.50 的 0、+0.05 的正號、(1,234) 的括號
 */
export function typedFormat(raw: string, { n, format }: Typed): string {
  const text = tidy(raw)
  if (text.startsWith('(')) return `${format}_);(${format})`
  const [, decimals, sign, power] = /^[+-]?\d(?:\.(\d*))?e([+-]?)(\d+)$/i.exec(text) ?? []
  if (power) return `${withPlaces('0', decimals)}E${sign || '-'}${zeros(power)}`
  const look = format || (asGeneral(text, n) ? '' : withPlaces('0', /\.(\d*)$/.exec(text)?.[1]))
  return /^\D*\+/.test(text) ? `+${look};-${look}` : look
}

/** 數字（不是打的，是資料裡的、公式算出來的）在 Excel 裡要用什麼格式：13 位的條碼不要變成 4.71009E+12 */
export const plainFormat = (n: number): string => (Number.isInteger(n) && !asGeneral(String(n), n) ? '0' : '')
