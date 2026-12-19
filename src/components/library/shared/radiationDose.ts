/**
 * 輻射工作人員劑量累積：以人員劑量計每月讀值（深部劑量 Hp(10)、淺部劑量 Hp(0.07)）
 * 累計當年與連續五年劑量，對照年限值、五年限值與皮膚限值，單月超過調查基準時需調查。
 */

export interface DoseReading {
  id: string
  person: string
  /** 'YYYY-MM' */
  period: string
  /** 深部等效劑量 Hp(10)，mSv */
  hp10: number
  /** 淺部等效劑量 Hp(0.07)，mSv（選填） */
  hp007?: number
  at: number
  by?: string
}

export interface DoseLimits {
  /** 單一年有效劑量上限 */
  annual: number
  /** 連續五年有效劑量上限 */
  fiveYear: number
  /** 皮膚（淺部）年劑量上限 */
  skin: number
  /** 年累計達此值開始警示（五年平均值） */
  annualWarn: number
  /** 單月深部劑量調查基準 */
  investigate: number
}

export const DOSE_LIMITS: DoseLimits = { annual: 50, fiveYear: 100, skin: 500, annualWarn: 20, investigate: 2 }

export type DoseStatus = 'ok' | 'investigate' | 'warn' | 'over'

export interface DoseTotals {
  person: string
  year: number
  /** 當年深部劑量累計 */
  ytd: number
  /** 連續五年（含當年）累計 */
  fiveYear: number
  /** 當年淺部劑量累計 */
  skin: number
  /** 當年 1–12 月深部劑量（無讀值為 null） */
  months: (number | null)[]
  /** 當年超過調查基準的月份（1–12） */
  flagged: number[]
}

const r2 = (v: number) => Math.round(v * 100) / 100

export function parsePeriod(p: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(p)
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2])
  return month >= 1 && month <= 12 ? { year, month } : null
}

export function doseTotals(readings: readonly DoseReading[], person: string, year: number, limits: DoseLimits = DOSE_LIMITS): DoseTotals {
  const months: (number | null)[] = Array.from({ length: 12 }, () => null)
  let ytd = 0
  let five = 0
  let skin = 0
  for (const r of readings) {
    if (r.person !== person) continue
    const p = parsePeriod(r.period)
    if (!p || p.year > year || p.year < year - 4) continue
    five += r.hp10
    if (p.year !== year) continue
    ytd += r.hp10
    skin += r.hp007 ?? 0
    months[p.month - 1] = r2((months[p.month - 1] ?? 0) + r.hp10)
  }
  const flagged = months.flatMap((v, i) => (v !== null && v >= limits.investigate ? [i + 1] : []))
  return { person, year, ytd: r2(ytd), fiveYear: r2(five), skin: r2(skin), months, flagged }
}

/** 超限 > 警示 > 調查 > 正常 */
export function doseStatus(t: DoseTotals, limits: DoseLimits = DOSE_LIMITS): DoseStatus {
  if (t.ytd > limits.annual || t.fiveYear > limits.fiveYear || t.skin > limits.skin) return 'over'
  if (t.ytd >= limits.annualWarn || t.fiveYear >= limits.fiveYear * 0.8) return 'warn'
  if (t.flagged.length) return 'investigate'
  return 'ok'
}

/** 今年剩餘可接受劑量（取年限值與五年限值剩餘中較小者） */
export function doseHeadroom(t: DoseTotals, limits: DoseLimits = DOSE_LIMITS): number {
  return r2(Math.max(0, Math.min(limits.annual - t.ytd, limits.fiveYear - t.fiveYear)))
}

export type DoseRejectKind = 'noPerson' | 'badPeriod' | 'badValue' | 'duplicate'

export function checkDoseReading(readings: readonly DoseReading[], r: Pick<DoseReading, 'person' | 'period' | 'hp10' | 'hp007'>): DoseRejectKind | null {
  if (!r.person.trim()) return 'noPerson'
  if (!parsePeriod(r.period)) return 'badPeriod'
  const bad = (v: number | undefined) => v !== undefined && (!Number.isFinite(v) || v < 0)
  if (!Number.isFinite(r.hp10) || r.hp10 < 0 || bad(r.hp007)) return 'badValue'
  if (readings.some((x) => x.person === r.person.trim() && x.period === r.period)) return 'duplicate'
  return null
}

export function nextDoseId(readings: readonly DoseReading[], period: string): string {
  const prefix = `RD-${period.replace('-', '')}-`
  let n = 0
  for (const r of readings) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
