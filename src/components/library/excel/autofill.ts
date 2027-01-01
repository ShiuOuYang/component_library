/**
 * 自動填入（填充控點）的數列判斷
 *
 * ⚠️ 原本的填充只做一件事：把來源範圍循環複製。
 *      1, 2       往下拉 → 1, 2, 1, 2     （Excel：3, 4）
 *      週一       往下拉 → 週一, 週一     （Excel：週二, 週三）
 *      =A1+B1     往下拉 → =A1+B1         （Excel：=A2+B2）← 最嚴重，結果全錯
 *
 * 這裡實作 Excel 的判斷順序（每一欄 / 每一列獨立判斷）：
 *   1. 日期 → 一天一天，兩個以上的照間隔；每個月同一天、每個月底的照月份。時間 → 一小時一小時
 *   2. 兩個以上的數字 → 延伸線性趨勢（最小平方法，等差數列時就是公差）
 *      只有一個數字 → 複製（Excel 預設行為，按 Ctrl 才會遞增）
 *   3. 年月（2026/11）→ 一個月一個月
 *   4. 同前綴、尾巴是數字的文字（「項目 1」「Q1」）→ 尾數遞增
 *   5. 內建清單（星期、月份）→ 沿清單循環
 *   6. 其他 → 循環複製
 *
 * 填出來的跟來源同一種寫法：1,000、2,000 → 3,000；2026/12/31 → 2027/1/1。
 *
 * 公式的平移不在這裡處理（需要來源位置），由呼叫端用 shiftFormula 做。
 */

import { addMonths, dateKind, daysInMonth, endOfMonth, formatSerial, isDateFormat, MAX_SERIAL, serialToParts } from './formula/dates'
import { commonFormat, formatNumber, plainLook } from './formula/numberFormat'
import { isLongCode, readTyped, type Typed } from './formula/typed'

export type FillValue = string | number

/** Excel 內建的自訂清單（中英文），比對時不分大小寫 */
const BUILTIN_LISTS: string[][] = [
  ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  // i18n-ignore：以下是用來辨識使用者輸入的資料（中文清單），不是介面文字
  ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'],
  // i18n-ignore
  ['週日', '週一', '週二', '週三', '週四', '週五', '週六'],
  // i18n-ignore
  ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'],
  // i18n-ignore
  ['第一季', '第二季', '第三季', '第四季'],
]

/** 避免 0.1+0.2 這種浮點尾巴出現在儲存格裡。🔧 整數不動：13 位的條碼原本會少掉最後一位（4710088410018 → …020） */
function clean(n: number): number {
  return Number.isInteger(n) ? n : Number(n.toPrecision(12))
}

/** 最小平方法線性趨勢：回傳 [截距, 斜率]（x 為 0..n-1） */
function linearTrend(ys: number[]): [number, number] {
  const n = ys.length
  const meanX = (n - 1) / 2
  const meanY = ys.reduce((a, b) => a + b, 0) / n
  let num = 0
  let den = 0
  for (let i = 0; i < n; i++) {
    num += (i - meanX) * (ys[i] - meanY)
    den += (i - meanX) ** 2
  }
  const slope = den === 0 ? 0 : num / den
  return [meanY - slope * meanX, slope]
}

/** 第 x 個是什麼：來源是 0 到 n-1，往回填的是負的。填不下去的是 null */
type Series = (x: number) => FillValue | null
/** 還沒寫成字的：第 x 個是多少 */
type Numbers = (x: number) => number | null

/** 每個都差一樣多的話，差多少 */
function evenStep<T extends number | bigint>(ys: T[]): T | null {
  const step = (ys[1] - ys[0]) as T
  return ys.every((y, i) => i === 0 || y - ys[i - 1] === step) ? step : null
}

/** 第 x 個數字：每個都差一樣多的照那個差（整數一個都不會差），不一樣的照趨勢 */
function trendOf(ys: number[]): (x: number) => number {
  const step = evenStep(ys)
  const [b, m] = step === null ? linearTrend(ys) : [ys[0], step]
  return (x) => b + m * x
}

/** 一天的秒數。時間照秒算，不留浮點誤差的尾巴 */
const DAY_SECONDS = 86_400
const toSecond = (n: number): number => Math.round(n * DAY_SECONDS) / DAY_SECONDS

/** 日期：一天一天，或照間隔；每個月同一天、每個月底的照月份 */
function daySeries(serials: number[]): Numbers {
  const known = (n: number | null) => (n === null || n < 1 || n > MAX_SERIAL ? null : n)
  const [first] = serials
  if (serials.length === 1) return (x) => known(first + x)

  const days = serials.map(serialToParts)
  const step = evenStep(days.map(({ year, month }) => year * 12 + month))
  const time = first % 1
  if (step && serials.every((n) => n % 1 === time)) {
    const later = (shift: typeof addMonths, x: number) => {
      const day = shift(first, step * x)
      return day === null ? null : known(day + time)
    }
    if (days.every(({ year, month, day }) => day === daysInMonth(year, month))) return (x) => later(endOfMonth, x)
    if (days.every(({ day }) => day === days[0].day)) return (x) => later(addMonths, x)
  }
  const at = trendOf(serials)
  const round = serials.every(Number.isInteger) ? Math.round : toSecond
  return (x) => known(round(at(x)))
}

/** 時間：一小時一小時，或照間隔。過了半夜從 0:00 開始；累計的時數（[h]:mm）一直加上去，沒有負的 */
function timeSeries(times: number[], isLong: boolean): Numbers {
  const at = times.length === 1 ? (x: number) => times[0] + x / 24 : trendOf(times)
  return (x) => {
    const n = toSecond(at(x))
    if (isLong) return n < 0 ? null : n
    return toSecond(n - Math.floor(n))
  }
}

/** 來源的一格是多少 */
interface Item extends Typed {
  /** 打的是一般的數字，填出來的也是；套了日期格式的（46054 → 2026/2/1）還是日期 */
  plain: boolean
}

function itemOf(v: FillValue, numFmt = ''): Item | null {
  const typed = typeof v === 'number' ? { n: v, format: '' } : readTyped(v)
  if (!typed || typed.format) return typed && { ...typed, plain: false }
  return { n: typed.n, format: isDateFormat(numFmt) ? numFmt : '', plain: true }
}

/** 數字、日期、時間；混在一起的不是數列 */
function numberSeries(items: Item[]): Series | null {
  const [kind, ...others] = new Set(items.map(({ format }) => dateKind(format)))
  if (others.length) return null
  const ns = items.map(({ n }) => n)
  if (kind) {
    const format = commonFormat(items.filter(({ plain }) => !plain).map(({ format: look }) => look))
    const at = kind === 'day' ? daySeries(ns) : timeSeries(ns, items[0].format.includes('['))
    return (x) => {
      const n = at(x)
      return n === null || !format ? n : formatSerial(n, format)
    }
  }
  if (ns.length === 1) return null // 單一數字：Excel 預設是複製
  const at = trendOf(ns)
  const format = commonFormat(items.map((item) => item.format || plainLook(item.n)))
  return (x) => {
    const n = clean(at(x))
    return format ? formatNumber(n, format) : n
  }
}

/** 年月：2026/11、2026-03、2026年3月。看起來不是月份的（2026-15）是編號 */
const YEAR_MONTH = /^(\d{4})([-/]|\u5e74)(0?[1-9]|1[0-2])(\u6708?)$/

function monthSeries(source: FillValue[]): Series | null {
  const months = source.map((v) => YEAR_MONTH.exec(String(v)))
  const [head] = months
  // i18n-ignore：打的是 2026/3 還是 2026年3月
  if (!head || !months.every((m) => m && m[2] === head[2] && !!m[4] === (m[2] === '\u5e74'))) return null
  const ns = months.map((m) => Number(m![1]) * 12 + Number(m![3]) - 1)
  const step = ns.length === 1 ? 1 : evenStep(ns)
  if (step === null) return null
  // 2026/11 看不出一位數的月份有沒有補 0：用 - 的多半有
  const written = months.map((m) => m![3])
  const width = written.some((m) => m[0] === '0') || (head[2] === '-' && written.every((m) => m.length > 1)) ? 2 : 1
  return (x) => {
    const n = ns[0] + step * x
    return `${Math.floor(n / 12)}${head[2]}${String((n % 12) + 1).padStart(width, '0')}${head[4]}`
  }
}

/** 「前綴 + 數字」：「項目 12」的 12 → 13，補 0 的位數不變。條碼（超過 15 位的數字）沒有前綴也算 */
function tailSeries(source: FillValue[]): Series | null {
  const parts = source.map((v) => (typeof v === 'string' ? /^(.*?)(\d+)$/.exec(v) : null))
  const [head] = parts
  if (!head || !parts.every((m) => m && m[1] === head[1])) return null
  const single = source.length === 1
  // 純數字的一格是複製，跟一般的數字一樣
  if (head[1] === '' && (single || !source.every((v) => isLongCode(String(v))))) return null
  const tails = parts.map((m) => m![2])
  const width = tails[tails.length - 1].length
  const show = (n: number | bigint) => head[1] + (n < 0 ? String(n) : String(n).padStart(width, '0'))

  if (!tails.some(isLongCode)) {
    const at = single ? (x: number) => Number(tails[0]) + x : trendOf(tails.map(Number))
    return (x) => show(Math.round(at(x)))
  }
  // 🔧 超過 15 位的一般的數字存不下，最後幾位會變成別的
  const ns = tails.map(BigInt)
  const step = single ? BigInt(1) : evenStep(ns)
  return step === null ? null : (x) => show(ns[0] + step * BigInt(x))
}

function findList(v: FillValue): { list: string[]; index: number } | null {
  if (typeof v !== 'string') return null
  const needle = v.trim().toLowerCase()
  for (const list of BUILTIN_LISTS) {
    const index = list.findIndex((item) => item.toLowerCase() === needle)
    if (index !== -1) return { list, index }
  }
  return null
}

/** 保留使用者輸入的大小寫風格（MON → TUE、mon → tue） */
function matchCase(template: string, word: string): string {
  if (template === template.toUpperCase()) return word.toUpperCase()
  if (template === template.toLowerCase()) return word.toLowerCase()
  return word
}

/**
 * 依來源值推算接下來的 count 個值。
 *
 * @param source    來源值，依填充方向排列（往下填就是由上到下）
 * @param count     要產生幾個
 * @param direction 1 = 接在最後一個之後；-1 = 接在第一個之前（往上 / 往左填）
 *                  回傳值依「離來源由近到遠」排列
 * @param numFmts   每一格指定的格式：46054 套了日期格式的是日期
 * @returns 無法辨識出數列時回傳 null，由呼叫端循環複製（公式也走那條路）
 */
export function extendSeries(source: FillValue[], count: number, direction: 1 | -1 = 1, numFmts: (string | undefined)[] = []): FillValue[] | null {
  if (source.length === 0 || count <= 0) return null
  // 公式不是數列：=A1+1 看起來像「前綴 + 尾數」，但遞增尾數會把公式改壞。
  // 公式由呼叫端用 shiftFormula 平移參照。
  if (source.some((v) => typeof v === 'string' && v.startsWith('='))) return null
  const n = source.length

  const items = source.map((v, i) => itemOf(v, numFmts[i]))
  const series = items.every((one) => one !== null) ? numberSeries(items as Item[]) : (monthSeries(source) ?? tailSeries(source))
  if (series) {
    const values = Array.from({ length: count }, (_, i) => series(direction === 1 ? n + i : -1 - i))
    // 填到 1900 年以前這種沒有的，整段照抄
    return values.includes(null) ? null : (values as FillValue[])
  }

  // 內建清單
  const hits = source.map(findList)
  if (hits.every((h) => h !== null) && hits.every((h) => h!.list === hits[0]!.list)) {
    const hs = hits as { list: string[]; index: number }[]
    const list = hs[0].list
    const len = list.length
    // 步長：單一來源為 1；多個時取相鄰差（週一、週三 → 步長 2）
    const step = n === 1 ? 1 : (((hs[1].index - hs[0].index) % len) + len) % len || len
    const anchor = direction === 1 ? hs[n - 1].index : hs[0].index
    const template = String(direction === 1 ? source[n - 1] : source[0])
    return Array.from({ length: count }, (_, i) => {
      const idx = (((anchor + direction * step * (i + 1)) % len) + len) % len
      return matchCase(template, list[idx])
    })
  }

  return null
}
