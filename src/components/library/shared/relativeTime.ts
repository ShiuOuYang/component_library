/**
 * 相對時間：「3 分鐘前」「2 小時後」「昨天」
 *
 * - 文字由 Intl.RelativeTimeFormat 依語系產生（zh-TW「3 分鐘前」、en「3 minutes ago」）
 * - 「天」以日曆日計算：早上 9 點看前一天晚上 11 點是「10 小時前」，看前天晚上 11 點是「前天」
 * - useNow()：所有元件共用一個時鐘（30 秒一跳），分頁在背景時不更新、切回來立刻更新
 */
import { getCurrentScope, onScopeDispose, readonly, ref, type Ref } from 'vue'
import { localeDate } from './intl'

export type TimeInput = Date | number | string

export type RelativeTimeUnit = 'now' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year'

export interface RelativeTimeParts {
  unit: RelativeTimeUnit
  /** 有正負號：負數是過去、正數是未來；now 為 0 */
  value: number
}

export interface FormatRelativeOptions {
  /** 現在時間（預設 Date.now()） */
  now?: TimeInput
  /** BCP 47 語系代碼（預設 zh-TW） */
  locale?: string
  /** auto：「昨天」「明天」；always：「1 天前」 */
  numeric?: 'auto' | 'always'
  /** 相差超過這麼多毫秒改顯示日期；0 或 Infinity 一律顯示相對時間（預設 7 天） */
  maxRelative?: number
  /** 45 秒內顯示的文字（預設「剛剛」） */
  justNow?: string
  /** 改顯示日期時的格式 */
  dateFormat?: Intl.DateTimeFormatOptions
}

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
export const DEFAULT_MAX_RELATIVE = 7 * DAY

export function toTime(t: TimeInput | null | undefined): number {
  if (t == null || t === '') return NaN
  if (t instanceof Date) return t.getTime()
  if (typeof t === 'number') return t
  return Date.parse(t)
}

const startOfDay = (ms: number) => {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** 兩個時間點相差幾個日曆日（考慮日光節約，以四捨五入消掉 23 / 25 小時的日子） */
function calendarDays(value: number, now: number): number {
  return Math.round((startOfDay(value) - startOfDay(now)) / DAY)
}

function calendarMonths(value: number, now: number): number {
  const a = new Date(value)
  const b = new Date(now)
  return (a.getFullYear() - b.getFullYear()) * 12 + (a.getMonth() - b.getMonth())
}

/**
 * 算出要用哪個單位與數值。
 * 45 秒內 now；45 分鐘內分鐘；22 小時內小時；之後依日曆日：7 天內天、4 週內週、12 個月內月，再久為年。
 */
export function relativeParts(value: TimeInput, now: TimeInput = Date.now()): RelativeTimeParts {
  const v = toTime(value)
  const n = toTime(now)
  const diff = v - n
  const abs = Math.abs(diff)
  const sign = diff < 0 ? -1 : 1
  if (abs < 45_000) return { unit: 'now', value: 0 }
  if (abs < 45 * MIN) return { unit: 'minute', value: sign * Math.max(1, Math.round(abs / MIN)) }
  if (abs < 22 * HOUR) {
    const h = Math.max(1, Math.round(abs / HOUR))
    // 「1 小時前」但已跨日（例如 00:10 看 23:20）仍以小時表示，比「昨天」精確
    return { unit: 'hour', value: sign * h }
  }
  const days = calendarDays(v, n)
  const absDays = Math.abs(days)
  // 22–24 小時但仍在同一天（00:30 → 23:00）：還是用小時
  if (days === 0) return { unit: 'hour', value: sign * Math.round(abs / HOUR) }
  if (absDays < 7) return { unit: 'day', value: days }
  if (absDays < 28) return { unit: 'week', value: Math.round(days / 7) }
  const months = calendarMonths(v, n)
  if (Math.abs(months) < 12) return { unit: 'month', value: months === 0 ? sign : months }
  const years = Math.round(months / 12)
  return { unit: 'year', value: years === 0 ? sign : years }
}

const rtfCache = new Map<string, Intl.RelativeTimeFormat>()
function rtf(locale: string, numeric: 'auto' | 'always'): Intl.RelativeTimeFormat {
  const key = `${locale}|${numeric}`
  let f = rtfCache.get(key)
  if (!f) {
    f = new Intl.RelativeTimeFormat(locale, { numeric })
    rtfCache.set(key, f)
  }
  return f
}

/** 完整日期時間（給 title / 提示用） */
export function formatAbsoluteTime(value: TimeInput, locale = 'zh-TW', options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' }): string {
  const v = toTime(value)
  if (!Number.isFinite(v)) return ''
  return localeDate(v, locale, options)
}

/** 「3 分鐘前」；超過 maxRelative 改顯示日期；時間無效時回傳空字串 */
export function formatRelativeTime(value: TimeInput, options: FormatRelativeOptions = {}): string {
  const v = toTime(value)
  const n = toTime(options.now ?? Date.now())
  if (!Number.isFinite(v) || !Number.isFinite(n)) return ''
  const locale = options.locale ?? 'zh-TW'
  const max = options.maxRelative ?? DEFAULT_MAX_RELATIVE
  if (max > 0 && Number.isFinite(max) && Math.abs(v - n) > max) {
    return formatAbsoluteTime(v, locale, options.dateFormat ?? { dateStyle: 'medium' })
  }
  const p = relativeParts(v, n)
  if (p.unit === 'now') return options.justNow ?? rtf(locale, 'auto').format(0, 'second')
  return rtf(locale, options.numeric ?? 'auto').format(p.value, p.unit)
}

// ---- 共用時鐘 ----

export const NOW_INTERVAL = 30_000
const clock = ref(Date.now())
let subscribers = 0
let timer: ReturnType<typeof setInterval> | null = null

const hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden'
function tick() {
  if (!hidden()) clock.value = Date.now()
}
function onVisibility() {
  if (!hidden()) clock.value = Date.now()
}
function start() {
  timer = setInterval(tick, NOW_INTERVAL)
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility)
}
function stop() {
  if (timer) clearInterval(timer)
  timer = null
  if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility)
}

/**
 * 共用的「現在時間」（毫秒），30 秒更新一次；畫面上一百個相對時間也只有一個計時器。
 * 在元件 setup / effect scope 裡呼叫，卸載時自動退訂，最後一個退訂時停止計時器。
 */
export function useNow(): Readonly<Ref<number>> {
  subscribers++
  if (subscribers === 1) start()
  clock.value = Date.now()
  if (getCurrentScope()) {
    onScopeDispose(() => {
      subscribers--
      if (subscribers === 0) stop()
    })
  }
  return readonly(clock)
}
