/**
 * 數字格式：0、#、千分位逗號、小數位數、百分比，前後可以有別的字（`"NT$"#,##0`、`0.0%`、`0" 件"`），
 * 正數、負數、零可以分開寫（`+0.00;-0.00`、`#,##0_);(#,##0)`）。日期格式在 dates.ts。
 */
import { dateKind } from './dates'
import { cleanNumber } from './value'
import { localeNumber } from '../../shared/intl'

/** 引號裡的、\ 後面的字照原樣；其他的字不能是格式用的（0 # , . %，和這裡看不懂的 ? @ [>100]） */
const LITERAL = String.raw`(?:"[^"]*"|\\.|[^0#,.%"\\?@[\]])*`
const NUMBER_FORMAT = new RegExp(String.raw`^(${LITERAL})([#0,]*)(?:\.(0+|#+))?(%?)(${LITERAL})$`)
const ONLY_TEXT = new RegExp(`^${LITERAL}$`)
const spoken = (literal: string): string => literal.replace(/"([^"]*)"|\\(.)/g, '$1$2')

/** 一個字一個字看：引號裡的一整段、\ 加一個字、_ 加一個字（留那個字的寬度）、* 加一個字（填滿）、顏色 */
const PIECES = /"[^"]*"|\\.|_.|\*.|\[(?:black|blue|cyan|green|magenta|red|white|yellow|color ?\d+)\]|[\s\S]/gi

/** 分號隔開的每一段：正數;負數;零 */
function sectionsOf(fmt: string): string[] {
  const parts = ['']
  for (const piece of fmt.match(PIECES) ?? []) {
    if (piece === ';') parts.push('')
    else if (piece.length > 1 && '*['.includes(piece[0])) continue
    else parts[parts.length - 1] += piece[0] === '_' && piece.length > 1 ? '\\ ' : piece
  }
  return parts
}

/** 照格式寫出來；看不懂的格式是 null */
export function formatNumber(n: number, fmt: string): string | null {
  const parts = sectionsOf(fmt)
  if (parts.length === 1) return inSection(n, parts[0])
  // 負號、括號寫在負數自己的那一段；零沒有寫的跟正數一樣
  const [at, size] = n < 0 ? [1, -n] : [n === 0 && parts.length > 2 ? 2 : 0, n]
  const section = parts[at].replace(/general/i, `"${cleanNumber(size)}"`)
  // 只有字的一段（零寫成 "-"、不顯示的空白）就是那幾個字
  return ONLY_TEXT.test(section) ? spoken(section) : inSection(size, section)
}

function inSection(n: number, fmt: string): string | null {
  const m = fmt.match(NUMBER_FORMAT)
  if (!m || (m[2] === '' && !m[3])) return null
  const [, prefix, intPart, decimals = '', percent, suffix] = m
  const digits = Math.min(20, decimals.length)
  const v = roundHalfAway(percent ? n * 100 : n, digits)
  const minInt = (intPart.match(/0/g) ?? []).length
  let s = localeNumber(Math.abs(v), 'en-US', {
    minimumFractionDigits: decimals.startsWith('#') ? 0 : digits,
    maximumFractionDigits: digits,
    useGrouping: intPart.includes(','),
    minimumIntegerDigits: Math.min(21, Math.max(1, minInt)),
  })
  if (minInt === 0 && s.startsWith('0.')) s = s.slice(1)
  if (minInt === 0 && s === '0') s = ''
  return (v < 0 ? '-' : '') + spoken(prefix) + s + percent + spoken(suffix)
}

const LOOSE = '?'

/**
 * 沒有格式的數字，跟別的放在一起看的時候算什麼（給 commonFormat）。
 * 一千以下的本來就不會打逗號：一欄是 1,200 和 800 的，加起來要是 2,000。後面是小數幾位：56.5 → `?.0`
 */
export function plainLook(n: number): string {
  if (Math.abs(n) >= 1000) return ''
  if (Number.isInteger(n)) return LOOSE
  // 除不盡的、太小的沒有固定幾位
  const decimals = /^-?\d+\.(\d{1,3})$/.exec(String(cleanNumber(n)))?.[1]
  return decimals ? `${LOOSE}.${'0'.repeat(decimals.length)}` : ''
}

/** 2026/12/30、10:15 看不出有沒有補 0，readDate 是猜的。這些不是猜的：2026/02/01、2026-2-1、8:30 */
const SURE = /^(?:yyyy[^-m]+mm|yyyy-m-|h:)/

/**
 * 幾種格式其實是同一種的話，算出來的照哪一個顯示；不同種的是空的。沒有格式的用 plainLook。
 *   - 小數位數不一樣的照多的（12% 和 12.5%）
 *   - 日期、時間寫法不一樣的照第一個，有秒的照有秒的；有沒有補 0 照看得出來的那一個
 */
export function commonFormat(formats: Iterable<string>): string {
  const given = [...formats]
  const grouped = given.some((one) => one.includes(','))
  const all = given.map((one) => (!one.startsWith(LOOSE) ? one : grouped ? `#,##0${one.slice(1)}` : ''))
  const [first = ''] = all
  const kind = dateKind(first)
  if (kind) {
    if (!all.every((one) => dateKind(one) === kind)) return ''
    const exact = all.filter((one) => kind === 'time' && /s/i.test(one))
    const from = exact.length ? exact : all
    return from.find((one) => SURE.test(one)) ?? from[0]
  }
  const bare = (one: string) => one.replace(/\.0+/, '')
  return all.every((one) => bare(one) === bare(first)) ? all.reduce((a, b) => (b.length > a.length ? b : a), first) : ''
}

/** Excel 的四捨五入：遠離零（-2.5 → -3），並避開 1.005 這種二進位誤差 */
export function roundHalfAway(n: number, digits: number): number {
  const f = 10 ** digits
  const scaled = Number((Math.abs(n) * f).toPrecision(15))
  return (Math.sign(n) * Math.round(scaled)) / f
}
