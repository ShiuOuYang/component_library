/**
 * 選了好幾格時，表格下面顯示的平均值、個數、加總；算出來的用什麼格式顯示。都是純函式。
 */
import { dateKind, isDateFormat } from '../formula/dates'
import { commonFormat } from '../formula/numberFormat'
import { cleanNumber } from '../formula/value'
import { formatValue } from '../values'
import { localeNumber } from '../../shared/intl'

/** 平均值、有內容的幾格、數字幾格、最小值、最大值、加總 */
export type ExcelSummary = 'average' | 'count' | 'numbers' | 'min' | 'max' | 'sum'

/** 沒有指定時顯示的，跟 Excel 一樣 */
export const SUMMARY: readonly ExcelSummary[] = ['average', 'count', 'sum']

/** 選到的那幾格算出來的。跟 =SUM(範圍) 看的一樣：公式算出來的文字不是數字，打的日期跟數字混在一起時不算 */
export interface Summary {
  /** 有內容的幾格 */
  count: number
  numbers: number
  /** 錯誤值幾格 */
  errors: number
  sum: number
  min: number
  max: number
  /** 那些數字各是什麼格式（給 commonFormat） */
  formats: ReadonlySet<string>
}

/** 下面的其中一項 */
export interface Stat {
  key: ExcelSummary | 'errors'
  text: string
  /** 按一下複製的：數字照原本的，貼到格子裡還是數字；日期、時間照顯示的 */
  copy: string
}

const same = (numFmt: string): string => numFmt
/** 平均值多半有小數：四捨五入到整數的話，2.5 會變成 3。沒有小數位的加兩位：0 → 0.00、"NT$"#,##0 → "NT$"#,##0.00 */
const finer = (numFmt: string): string => (isDateFormat(numFmt) || numFmt.includes('.') ? numFmt : numFmt.replace(/[0#](?=[^0#]*$)/, '$&.00'))
/** 日期。加起來沒有意義 */
const isDay = (numFmt: string): boolean => dateKind(numFmt) === 'day'
/** 時間加起來多半超過一天：hh:mm 的話，40 小時會變成 16:00 */
const total = (numFmt: string): string => (isDay(numFmt) ? '' : isDateFormat(numFmt) ? numFmt.replace(/\[?h+\]?/i, '[h]') : numFmt)

/**
 * 算一串數字的函式，照那些數字的格式，結果用什麼格式顯示。個數不是同一種東西，不用。
 * 日期、時間公式自己知道（見 formula/value.ts 的 Looked）
 */
export const LIST_FUNCTIONS: Record<string, (numFmt: string) => string> = {
  SUM: same,
  AVERAGE: finer,
  MEDIAN: finer,
  MIN: same,
  MAX: same,
  COUNT: () => '',
  COUNTA: () => '',
}

/** 沒有格式的數字：平均值留四位小數（小於 1 的留四位有效數字），其他照實寫 */
function plain(n: number, average: boolean): string {
  const digits = !average ? { maximumSignificantDigits: 15 } : Math.abs(n) < 1 ? { maximumSignificantDigits: 4 } : { maximumFractionDigits: 4 }
  return localeNumber(n, 'en-US', digits)
}

function stat(key: Stat['key'], n: number, numFmt = ''): Stat {
  const value = cleanNumber(n)
  const text = numFmt ? String(formatValue(value, numFmt)) : plain(value, key === 'average')
  return { key, text, copy: isDateFormat(numFmt) ? text : String(value) }
}

/** 照順序列出要顯示的；有內容的不到兩格就沒什麼好算的 */
export function statsOf({ count, numbers, errors, sum, min, max, formats }: Summary, keys: readonly ExcelSummary[]): Stat[] {
  if (count < 2) return []
  const numFmt = commonFormat(formats)
  const stats = keys.flatMap((key) => {
    if (key === 'count') return stat(key, count)
    if (key === 'numbers') return stat(key, numbers)
    // 裡面有錯誤值就算不出來，=SUM() 也是錯誤值
    if (!numbers || errors) return []
    if (key === 'average') return stat(key, sum / numbers, finer(numFmt))
    if (key === 'sum') return isDay(numFmt) ? [] : stat(key, sum, total(numFmt))
    return stat(key, key === 'min' ? min : max, numFmt)
  })
  return errors ? [...stats, stat('errors', errors)] : stats
}
