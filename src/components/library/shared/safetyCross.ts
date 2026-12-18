/**
 * 安全十字：每天一格記錄當日最嚴重的安全事件，排成十字形月曆，並計算無災害天數。
 */

/** 由輕到重：無事件、虛驚、急救處理、需通報（醫療／限工）、失能傷害 */
export type SafetyLevel = 'safe' | 'nearMiss' | 'firstAid' | 'recordable' | 'lostTime'
export const SAFETY_LEVELS: readonly SafetyLevel[] = ['safe', 'nearMiss', 'firstAid', 'recordable', 'lostTime']

export interface SafetyDay {
  /** YYYY-MM-DD */
  date: string
  level: SafetyLevel
  note?: string
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 毫秒轉 YYYY-MM-DD（本地時間） */
export function safetyDateOf(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** YYYY-MM-DD 之間相差的天數（b - a） */
export function safetyDaysBetween(a: string, b: string): number {
  const toUtc = (s: string) => {
    const [y, m, d] = s.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000)
}

/**
 * 十字形 7×7 格：上臂第 0–1 列第 2–4 欄、中段第 2–4 列整列、下臂第 5–6 列第 2–4 欄，
 * 依列由左到右填入 1 日到月底，其餘為 null。
 */
export function safetyCrossCells(year: number, month: number): (number | null)[] {
  const days = new Date(year, month, 0).getDate()
  const cells: (number | null)[] = []
  let day = 1
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const inCross = (r >= 2 && r <= 4) || (c >= 2 && c <= 4)
      cells.push(inCross && day <= days ? day++ : null)
    }
  }
  return cells
}

/** 距上一次 levels 中任一等級事件的天數；沒有事件時從 since 起算，再沒有則為 null */
export function safetyDaysWithout(days: readonly SafetyDay[], levels: readonly SafetyLevel[], today: string, since?: string): number | null {
  const last = days
    .filter((d) => levels.includes(d.level) && d.date <= today)
    .map((d) => d.date)
    .sort()
    .pop()
  const from = last ?? since
  return from === undefined ? null : Math.max(0, safetyDaysBetween(from, today))
}

/** 某月各等級的天數 */
export function safetyMonthSummary(days: readonly SafetyDay[], year: number, month: number): Record<SafetyLevel, number> {
  const prefix = `${year}-${pad(month)}-`
  const out: Record<SafetyLevel, number> = { safe: 0, nearMiss: 0, firstAid: 0, recordable: 0, lostTime: 0 }
  for (const d of days) if (d.date.startsWith(prefix)) out[d.level]++
  return out
}

export type SafetyCrossRejectKind = 'future' | 'badDate'
