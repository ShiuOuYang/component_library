/**
 * 寒冷作業：以加拿大環境部公式算風寒溫度，依 ACGIH 寒冷作業作息表（4 小時班）決定每段最長作業時間與暖身休息次數。
 * 作息表的規律是溫度每冷一級、風速每強一級，就往嚴格方向移一級：
 * 一般休息 → 75 分 / 2 次 → 55 分 / 3 次 → 40 分 / 4 次 → 30 分 / 5 次 → 停止非緊急作業。
 */

export type ColdRisk = 'low' | 'moderate' | 'high' | 'veryHigh' | 'severe' | 'extreme'

export interface ColdSchedule {
  /** 嚴格程度：-1 為一般休息，0–4 為各級作息，5 為停止非緊急作業 */
  step: number
  /** 每段最長作業分鐘數；一般休息或停止作業時為 null */
  maxWork: number | null
  /** 4 小時內的暖身休息次數；停止作業時為 0 */
  breaks: number
  cease: boolean
}

export interface ColdEntry {
  id: string
  person: string
  /** 進入冷區時間 */
  at: number
  /** 離開冷區時間 */
  out?: number
  /** 進入時的每段最長作業分鐘數 */
  maxWork: number | null
  by?: string
}

export type ColdRejectKind = 'noPerson' | 'cease' | 'inside' | 'warmingUp' | 'notInside'

/** 風寒溫度（°C，取一位小數）；氣溫高於 10°C 或風速低於 4.8 km/h 時回傳氣溫 */
export function windChill(temp: number, windKmh: number): number {
  if (temp > 10 || windKmh < 4.8) return Math.round(temp * 10) / 10
  const v = windKmh ** 0.16
  return Math.round((13.12 + 0.6215 * temp - 11.37 * v + 0.3965 * temp * v) * 10) / 10
}

/** 凍傷風險（依風寒溫度） */
export function coldRisk(wct: number): ColdRisk {
  if (wct > -10) return 'low'
  if (wct > -28) return 'moderate'
  if (wct > -40) return 'high'
  if (wct > -48) return 'veryHigh'
  if (wct > -55) return 'severe'
  return 'extreme'
}

const STEPS = [
  { maxWork: 75, breaks: 2 },
  { maxWork: 55, breaks: 3 },
  { maxWork: 40, breaks: 4 },
  { maxWork: 30, breaks: 5 },
]

/** 作息（4 小時班）；氣溫往冷的方向取整、風速往強的方向歸級 */
export function coldSchedule(temp: number, windKmh: number): ColdSchedule {
  const x = Math.floor(temp)
  if (x > -26) return { step: -1, maxWork: null, breaks: 1, cease: false }
  const row = x <= -43 ? 6 : x <= -40 ? 5 : x <= -38 ? 4 : x <= -35 ? 3 : x <= -32 ? 2 : x <= -29 ? 1 : 0
  const col = windKmh < 5 ? 0 : windKmh <= 8 ? 1 : windKmh <= 16 ? 2 : windKmh <= 24 ? 3 : 4
  const k = row + col
  if (k < 2) return { step: -1, maxWork: null, breaks: 1, cease: false }
  if (k >= 6) return { step: 5, maxWork: null, breaks: 0, cease: true }
  return { step: k - 2, ...STEPS[k - 2], cease: false }
}

/** 目前在冷區裡的人 */
export function coldInside(entries: readonly ColdEntry[]): ColdEntry[] {
  return entries.filter((e) => e.out === undefined)
}

/** 最近一次離開冷區的紀錄 */
export function coldLastExit(entries: readonly ColdEntry[], person: string): ColdEntry | undefined {
  let last: ColdEntry | undefined
  for (const e of entries) if (e.person === person && e.out !== undefined && (!last || (e.out ?? 0) > (last.out ?? 0))) last = e
  return last
}

/** 暖身還要幾毫秒（不需要時為 0） */
export function coldWarmupLeft(entries: readonly ColdEntry[], person: string, now: number, warmupMinutes = 10): number {
  const last = coldLastExit(entries, person)
  if (!last || last.out === undefined) return 0
  return Math.max(0, last.out + warmupMinutes * 60_000 - now)
}

/** 進入冷區前檢查 */
export function checkColdEnter(entries: readonly ColdEntry[], person: string, now: number, schedule: ColdSchedule, warmupMinutes = 10): ColdRejectKind | null {
  if (!person.trim()) return 'noPerson'
  if (schedule.cease) return 'cease'
  if (coldInside(entries).some((e) => e.person === person)) return 'inside'
  if (coldWarmupLeft(entries, person, now, warmupMinutes) > 0) return 'warmingUp'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個紀錄編號：CW-年月日-流水號 */
export function nextColdId(entries: readonly ColdEntry[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `CW-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const e of entries) if (e.id.startsWith(prefix)) n = Math.max(n, Number(e.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
