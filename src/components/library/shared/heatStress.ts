/**
 * 熱危害：由乾球、自然濕球、黑球溫度算出 WBGT，依工作負荷查出每小時作息。
 * 預設門檻為「高溫作業勞工作息時間標準」的 WBGT 值（°C）。
 */

export type HeatWorkload = 'light' | 'moderate' | 'heavy'

export const HEAT_WORKLOADS: readonly HeatWorkload[] = ['light', 'moderate', 'heavy']

export interface HeatLimitRow {
  /** 每小時作業時間比例（%） */
  work: number
  /** 各工作負荷可以採用這個作息的 WBGT 上限（含） */
  limits: Record<HeatWorkload, number>
}

/** 由寬到嚴：連續作業、75%、50%、25% */
export const DEFAULT_HEAT_LIMITS: readonly HeatLimitRow[] = [
  { work: 100, limits: { light: 30.6, moderate: 28.0, heavy: 25.9 } },
  { work: 75, limits: { light: 31.4, moderate: 29.4, heavy: 27.9 } },
  { work: 50, limits: { light: 32.2, moderate: 31.1, heavy: 30.0 } },
  { work: 25, limits: { light: 33.0, moderate: 32.6, heavy: 32.1 } },
]

export interface HeatInput {
  /** 乾球溫度 */
  dry?: number | null
  /** 自然濕球溫度 */
  wet?: number | null
  /** 黑球溫度 */
  globe?: number | null
  /** 戶外有日曬 */
  sun?: boolean
}

export type HeatLevel = 'ok' | 'regime' | 'stop'

export interface HeatRegime {
  level: HeatLevel
  /** 每小時作業分鐘 */
  workMinutes: number
  /** 每小時休息分鐘 */
  restMinutes: number
}

export interface HeatReading {
  id: string
  at: number
  area: string
  workload: HeatWorkload
  dry: number
  wet: number
  globe: number
  sun: boolean
  wbgt: number
  level: HeatLevel
  workMinutes: number
  by?: string
}

export type HeatRejectKind = 'noArea' | 'noValue' | 'wetAboveDry'

const round1 = (n: number) => Math.round(n * 10) / 10
const num = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

/** WBGT：有日曬 0.7 濕球 + 0.2 黑球 + 0.1 乾球；室內或無日曬 0.7 濕球 + 0.3 黑球 */
export function wbgt(input: HeatInput): number | null {
  if (!num(input.wet) || !num(input.globe)) return null
  if (input.sun) {
    if (!num(input.dry)) return null
    return round1(0.7 * input.wet + 0.2 * input.globe + 0.1 * input.dry)
  }
  return round1(0.7 * input.wet + 0.3 * input.globe)
}

/** 依 WBGT 與工作負荷查作息；超過最嚴的上限就要停止作業 */
export function heatRegime(value: number, workload: HeatWorkload, limits: readonly HeatLimitRow[] = DEFAULT_HEAT_LIMITS): HeatRegime {
  const rows = [...limits].sort((a, b) => b.work - a.work)
  const row = rows.find((r) => value <= r.limits[workload])
  if (!row) return { level: 'stop', workMinutes: 0, restMinutes: 60 }
  const workMinutes = Math.round((row.work / 100) * 60)
  return { level: row.work >= 100 ? 'ok' : 'regime', workMinutes, restMinutes: 60 - workMinutes }
}

/** 記錄前檢查 */
export function checkHeatReading(area: string, input: HeatInput): HeatRejectKind | null {
  if (!area.trim()) return 'noArea'
  if (!num(input.dry) || !num(input.wet) || !num(input.globe)) return 'noValue'
  if (input.wet > input.dry) return 'wetAboveDry'
  return null
}

/** 各區域最新一筆（依時間由新到舊） */
export function latestHeatByArea(readings: readonly HeatReading[]): HeatReading[] {
  const map = new Map<string, HeatReading>()
  for (const r of readings) {
    const cur = map.get(r.area)
    if (!cur || r.at > cur.at) map.set(r.area, r)
  }
  return [...map.values()].sort((a, b) => b.at - a.at)
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個量測編號：HS-年月日-流水號 */
export function nextHeatId(readings: readonly HeatReading[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `HS-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of readings) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
