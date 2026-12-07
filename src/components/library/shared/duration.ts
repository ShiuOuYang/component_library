/**
 * parseDuration / formatDuration — 時長的解析與顯示（ChptDurationInput 用，也可單獨使用）
 *
 * 解析接受（大小寫、全形數字與符號都可以）：
 * - 單位組合：`1h30m`、`1h 30m`、`1.5h`、`2d 4h`、`45s`、`1h30`（最後的數字是下一個較小的單位）
 *   語系可以再加別名（例如中文的「1 小時 30 分」）
 * - 時鐘格式：`1:30`（預設是 時:分；clockPair: 'ms' 時是 分:秒）、`1:30:15`（時:分:秒）
 * - 純數字：`90` → 依 numberUnit 解讀（預設分鐘）
 * - ISO 8601：`PT1H30M`、`P1DT2H`
 *
 * 一律以「秒」計算；空字串回傳 null，看不懂回傳 NaN。
 */

export type DurationUnit = 'd' | 'h' | 'min' | 's'

/** 每個單位的秒數 */
export const DURATION_SECONDS: Readonly<Record<DurationUnit, number>> = { d: 86400, h: 3600, min: 60, s: 1 }

/** 由大到小 */
const ORDER: readonly DurationUnit[] = ['d', 'h', 'min', 's']

const BUILTIN_ALIASES: Readonly<Record<DurationUnit, readonly string[]>> = {
  d: ['d', 'day', 'days'],
  h: ['h', 'hr', 'hrs', 'hour', 'hours'],
  min: ['m', 'min', 'mins', 'minute', 'minutes'],
  s: ['s', 'sec', 'secs', 'second', 'seconds'],
}

export interface ParseDurationOptions {
  /** 純數字的單位，預設 'min' */
  numberUnit?: DurationUnit
  /** 兩段時鐘格式的意思：'hm' = 時:分（預設）；'ms' = 分:秒 */
  clockPair?: 'hm' | 'ms'
  /** 額外的單位別名（例如語系的「小時」「分」） */
  aliases?: Partial<Record<DurationUnit, readonly string[]>>
}

/** 全形英數與符號 → 半形；全形空白 → 空白；頓號 → 逗號 */
function toHalfWidth(text: string): string {
  return text
    .replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ')
    .replace(/\u3001/g, ',')
}

function lookupUnit(word: string, aliases: ParseDurationOptions['aliases']): DurationUnit | null {
  const w = word.toLowerCase()
  for (const u of ORDER) {
    if (BUILTIN_ALIASES[u].includes(w)) return u
    if (aliases?.[u]?.some((a) => a.toLowerCase() === w)) return u
  }
  return null
}

function smaller(u: DurationUnit): DurationUnit | null {
  const i = ORDER.indexOf(u)
  return i >= 0 && i < ORDER.length - 1 ? ORDER[i + 1] : null
}

const NUM = String.raw`(\d+(?:\.\d+)?|\.\d+)`
const ISO = new RegExp(String.raw`^p(?:${NUM}d)?(?:t(?:${NUM}h)?(?:${NUM}m)?(?:${NUM}s)?)?$`)
const CLOCK = /^(\d+):(\d{1,2})(?::(\d{1,2}(?:\.\d+)?))?$/
const PLAIN = new RegExp(String.raw`^${NUM}$`)

/** 解析成秒；空白 → null，看不懂 → NaN */
export function parseDuration(text: string | null | undefined, options: ParseDurationOptions = {}): number | null {
  const s = toHalfWidth(String(text ?? '')).trim().toLowerCase()
  if (!s) return null

  if (PLAIN.test(s)) return parseFloat(s) * DURATION_SECONDS[options.numberUnit ?? 'min']

  const clock = CLOCK.exec(s)
  if (clock) {
    const a = Number(clock[1])
    const b = Number(clock[2])
    if (clock[3] !== undefined) {
      const c = Number(clock[3])
      if (b >= 60 || c >= 60) return NaN
      return a * 3600 + b * 60 + c
    }
    if (b >= 60) return NaN
    return options.clockPair === 'ms' ? a * 60 + b : a * 3600 + b * 60
  }

  if (s.startsWith('p')) {
    const iso = ISO.exec(s)
    if (!iso || s === 'p' || s === 'pt' || s.endsWith('t')) return NaN
    const [, d, h, m, sec] = iso
    return (Number(d ?? 0) * 86400) + (Number(h ?? 0) * 3600) + (Number(m ?? 0) * 60) + Number(sec ?? 0)
  }

  // 單位組合：數字 + 單位，之間可以有空白或逗號
  const token = new RegExp(String.raw`\s*${NUM}\s*([^\d\s.,:]*)\s*,?`, 'y')
  let pos = 0
  let total = 0
  let last: DurationUnit | null = null
  while (pos < s.length) {
    token.lastIndex = pos
    const m = token.exec(s)
    if (!m || token.lastIndex === pos) return NaN
    pos = token.lastIndex
    let unit: DurationUnit | null
    if (m[2]) {
      unit = lookupUnit(m[2], options.aliases)
      if (!unit) return NaN
    } else {
      // 沒有單位的數字只能放最後，代表前一個單位的下一級（1h30 = 1h30m）
      if (!last || pos < s.length) return NaN
      unit = smaller(last)
      if (!unit) return NaN
    }
    total += parseFloat(m[1]) * DURATION_SECONDS[unit]
    last = unit
  }
  return last ? total : NaN
}

export interface FormatDurationOptions {
  /** 'units'：1h 30m（預設）；'clock'：1:30 */
  style?: 'units' | 'clock'
  /** 最大的單位，預設 'h'（26 小時顯示成 26h，不是 1d 2h） */
  largestUnit?: DurationUnit
  /** 最小的單位，預設 'min'；更小的部分四捨五入 */
  smallestUnit?: DurationUnit
  /** 單一部分的文字（語系用）；預設 1h / 30m / 15s / 2d */
  part?: (n: number, unit: DurationUnit) => string
  /** 部分之間的分隔，預設一個空白 */
  separator?: string
}

const SHORT: Readonly<Record<DurationUnit, string>> = { d: 'd', h: 'h', min: 'm', s: 's' }
const defaultPart = (n: number, unit: DurationUnit): string => `${n}${SHORT[unit]}`

/** 依最小單位四捨五入（秒） */
export function roundDuration(seconds: number, smallestUnit: DurationUnit = 'min'): number {
  const step = DURATION_SECONDS[smallestUnit]
  return Math.round(seconds / step) * step
}

function unitRange(largest: DurationUnit, smallest: DurationUnit): DurationUnit[] {
  let lo = ORDER.indexOf(largest)
  let hi = ORDER.indexOf(smallest)
  if (lo > hi) [lo, hi] = [hi, lo]
  return ORDER.slice(lo, hi + 1)
}

/** 秒 → 文字；null / NaN → '' */
export function formatDuration(seconds: number | null | undefined, options: FormatDurationOptions = {}): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return ''
  const smallest = options.smallestUnit ?? 'min'
  let total = Math.max(0, roundDuration(seconds, smallest))

  if (options.style === 'clock') {
    // 時鐘格式最大到小時；至少兩段（只有分鐘時是 分:秒）
    let largest = options.largestUnit === 'd' || !options.largestUnit ? 'h' : options.largestUnit
    let small = smallest
    if (small === 'd') small = 'h'
    if (largest === small) {
      const next = smaller(small)
      if (next) small = next
      else largest = 'min'
    }
    const units = unitRange(largest, small)
    return units
      .map((u, i) => {
        const n = Math.floor(total / DURATION_SECONDS[u])
        total -= n * DURATION_SECONDS[u]
        return i === 0 ? String(n) : String(n).padStart(2, '0')
      })
      .join(':')
  }

  const part = options.part ?? defaultPart
  const units = unitRange(options.largestUnit ?? 'h', smallest)
  const out: string[] = []
  units.forEach((u, i) => {
    const size = DURATION_SECONDS[u]
    const n = i === units.length - 1 ? Math.round(total / size) : Math.floor(total / size)
    total -= n * size
    if (n) out.push(part(n, u))
  })
  return out.length ? out.join(options.separator ?? ' ') : part(0, units[units.length - 1])
}
