/**
 * 日期與時間（Excel 1900 日期系統）
 *
 * Excel 裡日期就是數字：1900-01-01 是 1，每過一天加 1，時間是小數部分（12:00 = 0.5）。
 * 所以 =B1-A1 就是相差天數、=A1+7 就是一週後，TEXT / 儲存格格式只決定「怎麼顯示」。
 *
 * ⚠️ Excel 為了相容 Lotus 1-2-3，把 1900 年當成閏年：序號 60 是不存在的 1900-02-29。
 *    1900-03-01 之後的序號因此都比「真實天數」多 1。這裡照 Excel 算，
 *    與 .xlsx 檔案、Excel 本身算出來的數字一致（例如 2026-09-28 = 46293）。
 */

const MS_PER_DAY = 86_400_000
/** 序號 0 對應的基準日（1899-12-30，已吸收 1900 閏年 bug；只適用序號 >= 61） */
const EPOCH = Date.UTC(1899, 11, 30)

/** 序號上限：9999-12-31 */
export const MAX_SERIAL = 2958465

/** 年月日 → 序號。月、日可以超出範圍（DATE(2026,13,1) = 2027-01-01、DATE(2026,3,0) = 2026-02-28） */
export function dateToSerial(year: number, month: number, day: number): number | null {
  // Excel：0~1899 的年份會加上 1900（DATE(26,1,1) = 1926-01-01）
  let y = Math.trunc(year)
  if (y >= 0 && y < 1900) y += 1900
  if (y < 0 || y > 9999) return null
  const ms = Date.UTC(y, 0, 1) + 0 // 先定在年初，再用 setUTCMonth / Date 處理溢位
  const d = new Date(ms)
  d.setUTCMonth(Math.trunc(month) - 1)
  d.setUTCDate(Math.trunc(day))
  let serial = Math.round((d.getTime() - EPOCH) / MS_PER_DAY)
  // 1900-03-01 之前的真實日期，Excel 序號少 1（因為沒有經過那天不存在的 2/29）
  if (serial < 61) serial -= 1
  if (serial < 0 || serial > MAX_SERIAL) return null
  return serial
}

export interface DateParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  /** 0 = 星期日 */
  weekday: number
}

/** 序號 → 年月日時分秒 */
export function serialToParts(serial: number): DateParts {
  const whole = Math.floor(serial)
  // 時間四捨五入到秒，避免 0.999999 顯示成 23:59:59 的下一天前一刻
  let seconds = Math.round((serial - whole) * 86400)
  let dayOffset = 0
  if (seconds >= 86400) {
    seconds -= 86400
    dayOffset = 1
  }
  const n = whole + dayOffset
  const time = {
    hour: Math.floor(seconds / 3600),
    minute: Math.floor((seconds % 3600) / 60),
    second: seconds % 60,
  }
  if (n === 60) return { year: 1900, month: 2, day: 29, weekday: 3, ...time } // Lotus 相容的假日期
  if (n === 0) return { year: 1900, month: 1, day: 0, weekday: 6, ...time } // Excel 把 0 顯示成 1900-01-00
  const ms = EPOCH + (n < 60 ? n + 1 : n) * MS_PER_DAY
  const d = new Date(ms)
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    weekday: d.getUTCDay(),
    ...time,
  }
}

/** 時分秒 → 一天中的比例 */
export function timeToFraction(hour: number, minute: number, second: number): number {
  const total = Math.trunc(hour) * 3600 + Math.trunc(minute) * 60 + Math.trunc(second)
  return (((total % 86400) + 86400) % 86400) / 86400
}

/** 當地時間的「現在」序號 */
export function nowSerial(now: Date = new Date()): number {
  const day = dateToSerial(now.getFullYear(), now.getMonth() + 1, now.getDate())!
  return day + timeToFraction(now.getHours(), now.getMinutes(), now.getSeconds())
}

/** 當地時間的「今天」序號 */
export function todaySerial(now: Date = new Date()): number {
  return Math.floor(nowSerial(now))
}

/** 8:30、08:30:15 */
const CLOCK = String.raw`(\d{1,2}):([0-5]\d)(?::([0-5]\d))?`
/** 2026-09-28、2026/9/28、2026.9.28，後面可以接時間 */
const DATE_TEXT = new RegExp(String.raw`^\s*(\d{4})([-/.])(\d{1,2})([-/.])(\d{1,2})(?:([ T])${CLOCK})?\s*$`)
/** 2026年9月28日，後面可以接時間。i18n-ignore：是打的資料，不是介面文字 */
const WRITTEN_DATE = new RegExp(String.raw`^\s*(\d{4})\s*(\u5e74)\s*(\d{1,2})\s*(\u6708)\s*(\d{1,2})\s*\u65e5(?:(\s*)${CLOCK})?\s*$`)
/** 8:30；超過一天的時數也是：40:00 */
const TIME_TEXT = /^\s*(\d{1,4}):([0-5]\d)(?::([0-5]\d))?\s*$/

const clock = (h: string, seconds: string | undefined): string => `${h.length > 1 ? 'hh' : 'h'}:mm${seconds === undefined ? '' : ':ss'}`

/**
 * 日期、時間的文字 → 序號，和照它顯示的格式：2026/2/1 是 46054、`yyyy/m/d`。
 *
 * 月日不合法（2026-02-30）、不是日期的是 null —— 與 Excel 相同，不會滾到 3 月。
 */
export function readDate(text: string): { n: number; format: string } | null {
  const m = DATE_TEXT.exec(text) ?? WRITTEN_DATE.exec(text)
  if (m) {
    const [, year, a, month, b, day, gap, h, minute, second] = m
    const [y, mo, d] = [Number(year), Number(month), Number(day)]
    // Excel 的日期從 1900 年開始，更早的是文字
    if (y < 1900 || mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo) || Number(h ?? 0) > 23) return null
    // 2026/12/30 看不出有沒有補 0：用 - 的多半有，用 / 的沒有
    const padded = month[0] === '0' || day[0] === '0' || (a === '-' && month.length + day.length === 4)
    const [mm, dd] = padded ? ['mm', 'dd'] : ['m', 'd']
    // i18n-ignore：照打的寫法
    const date = a === '\u5e74' ? `yyyy"${a}"${mm}"${b}"${dd}"\u65e5"` : `yyyy${a}${mm}${b}${dd}`
    const serial = dateToSerial(y, mo, d)!
    if (h === undefined) return { n: serial, format: date }
    return { n: serial + timeToFraction(Number(h), Number(minute), Number(second ?? 0)), format: `${date}${gap === 'T' ? '"T"' : gap}${clock(h, second)}` }
  }
  const t = TIME_TEXT.exec(text)
  if (!t) return null
  const [, h, minute, second] = t
  const long = Number(h) > 23
  return { n: (Number(h) * 3600 + Number(minute) * 60 + Number(second ?? 0)) / 86400, format: long ? `[h]:mm${second === undefined ? '' : ':ss'}` : clock(h, second) }
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

export function daysInMonth(y: number, m: number): number {
  return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
}

/**
 * 幾個月後（負的是幾個月前）的那個月的哪一天。
 * 🔧 1900 年以前的沒有：原本 1899 年當成 3799 年（DATE 才會這樣算），EDATE("1900/1/31",-1) 是 3799-12-31
 */
function inMonth(serial: number, months: number, pick: (last: number, day: number) => number): number | null {
  const p = serialToParts(serial)
  const total = p.year * 12 + (p.month - 1) + Math.trunc(months)
  const y = Math.floor(total / 12)
  const m = (total % 12) + 1
  return y < 1900 ? null : dateToSerial(y, m, pick(daysInMonth(y, m), p.day))
}

/** 加減月份，日期超過該月天數時貼齊月底（EDATE(2026-01-31, 1) = 2026-02-28） */
export const addMonths = (serial: number, months: number): number | null => inMonth(serial, months, Math.min)

/** 月底（EOMONTH） */
export const endOfMonth = (serial: number, months: number): number | null => inMonth(serial, months, (last) => last)

// ---------------------------------------------------------------------------
// 日期格式
// ---------------------------------------------------------------------------

/** 格式字串裡有日期 / 時間代碼（y、d、h、s，或 m 搭配前面幾種） */
export function isDateFormat(fmt: string): boolean {
  return dateKind(fmt) !== null
}

/** 格式顯示的是哪一天，還是幾點、多久；一般的數字是 null。🔧 中括號裡的不看：原本 [Red]0 的 d 被當成日 */
export function dateKind(fmt: string): 'day' | 'time' | null {
  const bare = fmt.replace(/"[^"]*"|\\.|\[(?!(?:h+|m+|s+)\])[^\]]*\]/gi, '')
  return /[yd]/i.test(bare) || /^m+$/i.test(bare.trim()) ? 'day' : /[hs]/i.test(bare) ? 'time' : null
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0')

/**
 * 依格式代碼顯示日期序號：yyyy / yy、m / mm（月）、d / dd、h / hh、m / mm（分：前面是 h 或後面是 s 時）、s / ss、
 * 以及引號包起來的字面文字（"年"）。與 Excel 一樣，m 是月還是分由前後文決定。
 *
 * 中括號裡的是累計：[h]:mm 不會每 24 小時歸零，三天的工時是 24:00，不是 00:00。
 */
export function formatSerial(serial: number, fmt: string): string {
  const p = serialToParts(serial)
  const tokens: { t: string; lit?: boolean; all?: boolean }[] = []
  for (let i = 0; i < fmt.length; ) {
    const ch = fmt[i]
    if (ch === '"') {
      const end = fmt.indexOf('"', i + 1)
      const lit = end === -1 ? fmt.slice(i + 1) : fmt.slice(i + 1, end)
      tokens.push({ t: lit, lit: true })
      i = end === -1 ? fmt.length : end + 1
      continue
    }
    if (ch === '\\' && i + 1 < fmt.length) {
      tokens.push({ t: fmt[i + 1], lit: true })
      i += 2
      continue
    }
    const all = /^\[(h+|m+|s+)\]/i.exec(fmt.slice(i))
    if (all) {
      tokens.push({ t: all[1].toLowerCase(), all: true })
      i += all[0].length
      continue
    }
    // 其他的中括號是顏色、哪一國的寫法（[$-404]），不顯示
    const hidden = /^\[[^\]]*\]/.exec(fmt.slice(i))
    if (hidden) {
      i += hidden[0].length
      continue
    }
    const lower = ch.toLowerCase()
    if ('ymdhs'.includes(lower)) {
      let j = i
      while (j < fmt.length && fmt[j].toLowerCase() === lower) j++
      tokens.push({ t: fmt.slice(i, j).toLowerCase() })
      i = j
      continue
    }
    tokens.push({ t: ch, lit: true })
    i++
  }

  const code = (k: number) => (tokens[k] && !tokens[k].lit ? tokens[k].t[0] : null)
  /** 找前 / 後一個代碼（跳過分隔符號） */
  const neighbour = (k: number, step: 1 | -1) => {
    for (let j = k + step; j >= 0 && j < tokens.length; j += step) {
      const c = code(j)
      if (c) return c
    }
    return null
  }

  const seconds = Math.round(serial * 86400)
  const whole = (unit: string) => Math.floor(seconds / (unit === 'h' ? 3600 : unit === 'm' ? 60 : 1))

  return tokens
    .map((tok, k) => {
      if (tok.lit) return tok.t
      const len = tok.t.length
      if (tok.all) return pad(whole(tok.t[0]), len)
      switch (tok.t[0]) {
        case 'y':
          return len <= 2 ? pad(p.year % 100) : String(p.year)
        case 'd':
          return len >= 2 ? pad(p.day) : String(p.day)
        case 'h':
          return len >= 2 ? pad(p.hour) : String(p.hour)
        case 's':
          return len >= 2 ? pad(p.second) : String(p.second)
        case 'm': {
          const isMinute = neighbour(k, -1) === 'h' || neighbour(k, 1) === 's'
          const v = isMinute ? p.minute : p.month
          return len >= 2 ? pad(v) : String(v)
        }
        default:
          return tok.t
      }
    })
    .join('')
}
