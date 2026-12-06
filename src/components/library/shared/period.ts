/**
 * period（CHPT 主題） - 日 / 週 / 月 / 季 / 年的期間計算
 *
 * 給 ChptPeriodPicker 與報表查詢用：
 * ```ts
 * periodRange(new Date(2026, 11, 6), 'week')   // { start: 12/1 00:00, end: 12/7 23:59:59.999 }
 * shiftPeriod(new Date(2026, 11, 6), 'month', -1) // 2026/11/1
 * weekNumber(new Date(2026, 11, 6))             // { year: 2026, week: 49 }（ISO 8601）
 * ```
 * 一律用本地時間；end 是該期間最後一毫秒（含），查詢條件用 `<= end`，或用 `nextStart` 寫成 `< nextStart`。
 */

export type PeriodUnit = 'day' | 'week' | 'month' | 'quarter' | 'year'

export const PERIOD_UNITS: readonly PeriodUnit[] = ['day', 'week', 'month', 'quarter', 'year']

export interface PeriodRange {
  unit: PeriodUnit
  /** 期間第一天 00:00 */
  start: Date
  /** 期間最後一毫秒 */
  end: Date
  /** 下一期的開始（不含），寫 `< nextStart` 的查詢用 */
  nextStart: Date
}

export interface PeriodOptions {
  /** 一週從星期幾開始（0 = 週日，1 = 週一），預設 1 */
  weekStartsOn?: number
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** 期間的開始 */
export function periodStart(date: Date, unit: PeriodUnit, options: PeriodOptions = {}): Date {
  const d = startOfDay(date)
  switch (unit) {
    case 'day':
      return d
    case 'week': {
      const weekStart = options.weekStartsOn ?? 1
      const diff = (d.getDay() - weekStart + 7) % 7
      return new Date(d.getFullYear(), d.getMonth(), d.getDate() - diff)
    }
    case 'month':
      return new Date(d.getFullYear(), d.getMonth(), 1)
    case 'quarter':
      return new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3, 1)
    case 'year':
      return new Date(d.getFullYear(), 0, 1)
  }
}

/** 往前 / 往後 n 期（回傳該期的開始）；月、季、年以期間開始計算，不會遇到 1/31 + 1 個月跳到 3 月的問題 */
export function shiftPeriod(date: Date, unit: PeriodUnit, n: number, options: PeriodOptions = {}): Date {
  const s = periodStart(date, unit, options)
  switch (unit) {
    case 'day':
      return new Date(s.getFullYear(), s.getMonth(), s.getDate() + n)
    case 'week':
      return new Date(s.getFullYear(), s.getMonth(), s.getDate() + n * 7)
    case 'month':
      return new Date(s.getFullYear(), s.getMonth() + n, 1)
    case 'quarter':
      return new Date(s.getFullYear(), s.getMonth() + n * 3, 1)
    case 'year':
      return new Date(s.getFullYear() + n, 0, 1)
  }
}

/** 包含 date 的期間 */
export function periodRange(date: Date, unit: PeriodUnit, options: PeriodOptions = {}): PeriodRange {
  const start = periodStart(date, unit, options)
  const nextStart = shiftPeriod(start, unit, 1, options)
  return { unit, start, end: new Date(nextStart.getTime() - 1), nextStart }
}

/** 兩個日期是否在同一期 */
export function isSamePeriod(a: Date, b: Date, unit: PeriodUnit, options: PeriodOptions = {}): boolean {
  return periodStart(a, unit, options).getTime() === periodStart(b, unit, options).getTime()
}

/**
 * 週次
 * - 週一開始（預設）：ISO 8601，第 1 週是含有當年第一個星期四的那週，年份可能與日期不同（12/29 可能是隔年第 1 週）
 * - 其他：含有 1/1 的那週是第 1 週
 */
export function weekNumber(date: Date, options: PeriodOptions = {}): { year: number; week: number } {
  const weekStart = options.weekStartsOn ?? 1
  const d = startOfDay(date)
  if (weekStart === 1) {
    // 移到同週的星期四，它所在的年份就是 ISO 週年
    const thursday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - ((d.getDay() + 6) % 7))
    const year = thursday.getFullYear()
    const firstThursday = new Date(year, 0, 4)
    const week1Start = periodStart(firstThursday, 'week', { weekStartsOn: 1 })
    return { year, week: Math.round((periodStart(d, 'week', options).getTime() - week1Start.getTime()) / 604_800_000) + 1 }
  }
  const year = d.getFullYear()
  const week1Start = periodStart(new Date(year, 0, 1), 'week', { weekStartsOn: weekStart })
  return { year, week: Math.round((periodStart(d, 'week', { weekStartsOn: weekStart }).getTime() - week1Start.getTime()) / 604_800_000) + 1 }
}

/** 季（1–4） */
export function quarterOf(date: Date): number {
  return Math.floor(date.getMonth() / 3) + 1
}
