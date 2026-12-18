/**
 * 呼吸防護具定量密合度測試：每個動作量得一個密合係數（FF），
 * 整體密合係數 = 列入計算的動作數 ÷ Σ(1 ÷ FF)（調和平均），依面體類型的門檻判定（預設半面體 100、全面體 500）。
 * 預設動作採 OSHA 1910.134 附錄 A 的 8 個動作，其中「做鬼臉」不列入計算。
 */

export type FitMaskType = 'halfMask' | 'fullFace'

export interface FitExercise {
  id: string
  label: string
  /** 不列入整體計算 */
  excluded?: boolean
}

export interface FitMask {
  id: string
  name: string
  type: FitMaskType
  sizes?: string[]
}

export interface FitRecord {
  id: string
  at: number
  person: string
  mask: string
  maskName: string
  maskType: FitMaskType
  size?: string
  factors: Record<string, number>
  overall: number
  pass: boolean
  /** 下次測試期限（合格時） */
  nextDue?: number
  by?: string
}

export type FitRejectKind = 'noPerson' | 'noMask' | 'incomplete'
export type FitStatus = 'none' | 'valid' | 'dueSoon' | 'expired' | 'failed'

/** 預設動作 id（名稱來自語系 respiratorFit.defaultExercises）；grimace 不列入計算 */
export const DEFAULT_FIT_EXERCISES = ['normal1', 'deep', 'sideToSide', 'upDown', 'talking', 'grimace', 'bending', 'normal2'] as const
export type DefaultFitExerciseId = (typeof DEFAULT_FIT_EXERCISES)[number]

export const DEFAULT_FIT_PASS: Record<FitMaskType, number> = { halfMask: 100, fullFace: 500 }

/** 整體密合係數（取整數）；有列入計算的動作沒填時為 null */
export function fitOverall(exercises: readonly FitExercise[], factors: Record<string, number | null | undefined>): number | null {
  const used = exercises.filter((e) => !e.excluded)
  if (!used.length) return null
  let sum = 0
  for (const e of used) {
    const f = factors[e.id]
    if (typeof f !== 'number' || !Number.isFinite(f) || f <= 0) return null
    sum += 1 / f
  }
  return Math.round(used.length / sum)
}

/** 測試前檢查 */
export function checkFitTest(person: string, mask: FitMask | undefined, exercises: readonly FitExercise[], factors: Record<string, number | null | undefined>): FitRejectKind | null {
  if (!person.trim()) return 'noPerson'
  if (!mask) return 'noMask'
  if (fitOverall(exercises, factors) === null) return 'incomplete'
  return null
}

/** 加月份（月底對齊） */
export function fitAddMonths(at: number, months: number): number {
  const d = new Date(at)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + months)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return d.getTime()
}

/** 某人目前的密合度狀態（以最新一筆為準）；dueSoon 為期限前 soonDays 天內 */
export function fitStatus(records: readonly FitRecord[], person: string, now: number, soonDays = 30): { status: FitStatus; latest?: FitRecord } {
  let latest: FitRecord | undefined
  for (const r of records) if (r.person === person && (!latest || r.at > latest.at)) latest = r
  if (!latest) return { status: 'none' }
  if (!latest.pass) return { status: 'failed', latest }
  const due = latest.nextDue ?? Infinity
  if (now > due) return { status: 'expired', latest }
  if (due - now <= soonDays * 86_400_000) return { status: 'dueSoon', latest }
  return { status: 'valid', latest }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個測試編號：FT-年月日-流水號 */
export function nextFitId(records: readonly FitRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `FT-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
