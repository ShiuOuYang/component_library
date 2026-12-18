/**
 * 壓降式洩漏測試：充氣到測試壓力、穩壓後量測起始壓力 p1，經過 seconds 秒量測結束壓力 p2。
 * 洩漏率（sccm，標準狀態每分鐘毫升）= 測試容積 mL × (壓降 kPa ÷ 101.325) ÷ (秒數 ÷ 60)。
 * 有填充壓力時，起始壓力低於填充壓力 grossPct% 以上視為大漏（保不住壓）。
 */

const ATM = 101.325

export interface LeakConditions {
  /** 測試容積（工件內部 + 治具管路）mL */
  volume: number
  /** 測試時間（秒） */
  seconds: number
  /** 洩漏率上限 sccm */
  limit: number
  /** 填充壓力 kPa（選填，用於判斷大漏） */
  fill?: number
  /** 起始壓力低於填充壓力多少百分比視為大漏，預設 10 */
  grossPct?: number
}

export interface LeakReadings {
  /** 起始壓力 kPa */
  p1: number
  /** 結束壓力 kPa */
  p2: number
}

export type LeakVerdict = 'pass' | 'fail' | 'gross'

export interface LeakResult {
  /** 壓降 kPa */
  dp: number
  /** 洩漏率 sccm */
  rate: number
  /** 上限對應的允許壓降 kPa */
  maxDp: number
  verdict: LeakVerdict
}

export interface LeakRecord {
  id: string
  at: number
  serial: string
  conditions: LeakConditions
  readings: LeakReadings
  result: LeakResult
  by?: string
}

const r2 = (v: number) => Math.round(v * 100) / 100
const r3 = (v: number) => Math.round(v * 1000) / 1000

/** 洩漏率 sccm */
export function leakRate(volume: number, dp: number, seconds: number): number {
  if (seconds <= 0) return Infinity
  return r2((volume * (dp / ATM)) / (seconds / 60))
}

/** 上限對應的允許壓降 kPa */
export function leakMaxDrop(c: Pick<LeakConditions, 'volume' | 'seconds' | 'limit'>): number {
  if (c.volume <= 0) return Infinity
  return r3((c.limit * (c.seconds / 60) * ATM) / c.volume)
}

/** 判定結果 */
export function leakEvaluate(c: LeakConditions, r: LeakReadings): LeakResult {
  const dp = r3(r.p1 - r.p2)
  const rate = leakRate(c.volume, dp, c.seconds)
  const maxDp = leakMaxDrop(c)
  const gross = c.fill !== undefined && r.p1 < c.fill * (1 - (c.grossPct ?? 10) / 100)
  const verdict: LeakVerdict = gross ? 'gross' : rate <= c.limit ? 'pass' : 'fail'
  return { dp, rate, maxDp, verdict }
}

export type LeakRejectKind = 'noSerial' | 'noConditions' | 'noReadings' | 'pressureRise'

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** 欄位檢查 */
export function checkLeakInput(c: Partial<LeakConditions>, r: Partial<Record<keyof LeakReadings, number | null>>): Exclude<LeakRejectKind, 'noSerial'> | null {
  if (!num(c.volume) || c.volume <= 0 || !num(c.seconds) || c.seconds <= 0 || !num(c.limit) || c.limit < 0) return 'noConditions'
  if (!num(r.p1) || !num(r.p2)) return 'noReadings'
  if (r.p2 > r.p1) return 'pressureRise'
  return null
}

/** 統計良率 */
export function leakSummary(records: readonly LeakRecord[]): { total: number; pass: number; fail: number; gross: number; yieldPct: number | null } {
  const s = { total: records.length, pass: 0, fail: 0, gross: 0 }
  for (const r of records) s[r.result.verdict] += 1
  return { ...s, yieldPct: s.total ? Math.round((s.pass / s.total) * 1000) / 10 : null }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個測試編號：LK-年月日-流水號 */
export function nextLeakId(records: readonly LeakRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `LK-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
