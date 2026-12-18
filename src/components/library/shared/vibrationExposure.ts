/**
 * 手臂振動暴露：依各工具的振動值（m/s²）與扳機時間，換算八小時等效振動暴露 A(8) 與暴露點數。
 * 預設行動值 2.5、限值 5 m/s²；點數 = 2 × a² × 小時，行動值為 100 點、限值為 400 點。
 */

export interface VibTool {
  id: string
  name: string
  /** 振動值（三軸合成，m/s²） */
  magnitude: number
}

export interface VibUse {
  tool: string
  name: string
  magnitude: number
  /** 扳機時間（分） */
  minutes: number
}

export type VibLevel = 'ok' | 'action' | 'over'

export interface VibResult {
  /** A(8)，取兩位小數 */
  a8: number
  /** 暴露點數，取整數 */
  points: number
  totalMinutes: number
  level: VibLevel
}

export interface VibRecord {
  id: string
  at: number
  worker: string
  uses: VibUse[]
  a8: number
  points: number
  level: VibLevel
  by?: string
}

export type VibRejectKind = 'noWorker' | 'noUse'

const ok = (x: number) => Number.isFinite(x) && x > 0

/** 某工具使用一段時間的點數 */
export function vibPoints(magnitude: number, minutes: number): number {
  if (!ok(magnitude) || !ok(minutes)) return 0
  return 2 * magnitude ** 2 * (minutes / 60)
}

/** 合計 A(8) 與點數 */
export function vibExposure(uses: readonly Pick<VibUse, 'magnitude' | 'minutes'>[], eav = 2.5, elv = 5): VibResult {
  let sum = 0
  let totalMinutes = 0
  for (const u of uses) {
    if (!ok(u.magnitude) || !ok(u.minutes)) continue
    sum += u.magnitude ** 2 * u.minutes
    totalMinutes += u.minutes
  }
  const raw = Math.sqrt(sum / 480)
  const a8 = Math.round(raw * 100) / 100
  return {
    a8,
    points: Math.round(sum / 30),
    totalMinutes,
    level: raw > elv ? 'over' : raw >= eav ? 'action' : 'ok',
  }
}

/** 目前 A(8) 下，再用某工具幾分鐘會到 limit（已到為 0；振動值無效為 Infinity） */
export function vibMinutesLeft(magnitude: number, currentA8: number, limit: number): number {
  if (!ok(magnitude)) return Infinity
  const left = ((limit ** 2 - Math.max(0, currentA8) ** 2) * 480) / magnitude ** 2
  return left <= 0 ? 0 : Math.floor(left)
}

/** 記錄前檢查 */
export function checkVibRecord(worker: string, uses: readonly Pick<VibUse, 'magnitude' | 'minutes'>[]): VibRejectKind | null {
  if (!worker.trim()) return 'noWorker'
  if (!uses.some((u) => ok(u.magnitude) && ok(u.minutes))) return 'noUse'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個紀錄編號：HAV-年月日-流水號 */
export function nextVibId(records: readonly VibRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `HAV-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
