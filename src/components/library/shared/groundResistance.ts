/**
 * 接地電阻量測（三點電位降法）：輔助電流極打在遠處，電位極分別放在 52%、62%、72% 距離量測。
 * 三個讀值彼此接近（52% 與 72% 都在 62% 讀值的 ±tolerance% 內）才代表電極距離足夠、量測有效，
 * 有效時以 62% 讀值為接地電阻並與接地種類的上限比較。
 */

export type GroundKind = 'special' | 'type1' | 'type2' | 'type3' | 'lightning'

/** 各接地種類的電阻上限（Ω） */
export const GROUND_LIMITS: Record<GroundKind, number> = { special: 10, type1: 25, type2: 50, type3: 100, lightning: 10 }

export interface GroundPoint {
  id: string
  name: string
  kind: GroundKind
  /** 覆寫上限 Ω */
  limit?: number
}

export interface GroundReadings {
  /** 電位極在 52% 距離的讀值 Ω */
  r52: number
  r62: number
  r72: number
}

export interface GroundEvaluation {
  /** 接地電阻（62% 讀值）Ω */
  resistance: number
  /** 52% 與 72% 讀值偏離 62% 讀值的最大百分比 */
  spread: number
  /** 讀值穩定、量測有效 */
  valid: boolean
  /** 有效且不超過上限 */
  pass: boolean
}

export interface GroundTest extends GroundEvaluation {
  id: string
  pointId: string
  at: number
  readings: GroundReadings
  limit: number
  by?: string
}

/** 接地點的上限 */
export function groundLimit(point: Pick<GroundPoint, 'kind' | 'limit'>): number {
  return point.limit ?? GROUND_LIMITS[point.kind]
}

/** 52% / 72% 讀值偏離 62% 讀值的最大百分比，四捨五入到 0.1 */
export function groundSpread(r: GroundReadings): number {
  if (r.r62 <= 0) return r.r52 === 0 && r.r72 === 0 ? 0 : Infinity
  const dev = Math.max(Math.abs(r.r52 - r.r62), Math.abs(r.r72 - r.r62)) / r.r62
  return Math.round(dev * 1000) / 10
}

/** 判定量測結果 */
export function groundEvaluate(r: GroundReadings, limit: number, tolerance = 5): GroundEvaluation {
  const spread = groundSpread(r)
  const valid = spread <= tolerance
  return { resistance: r.r62, spread, valid, pass: valid && r.r62 <= limit }
}

export type GroundRejectKind = 'noPoint' | 'noReadings' | 'unstable'

/** 讀值是否齊全 */
export function checkGroundReadings(r: Partial<Record<keyof GroundReadings, number | null>>): 'noReadings' | null {
  const ok = (v: number | null | undefined) => typeof v === 'number' && Number.isFinite(v) && v >= 0
  return ok(r.r52) && ok(r.r62) && ok(r.r72) ? null : 'noReadings'
}

export type GroundDueState = 'never' | 'ok' | 'soon' | 'overdue'

export interface GroundDue {
  state: GroundDueState
  /** 下次應量測時間 */
  dueAt?: number
  /** 距到期天數（負數為逾期） */
  daysLeft?: number
}

const DAY = 86_400_000

/** 依最後一次量測推算到期狀態 */
export function groundDue(lastAt: number | undefined, now: number, intervalDays = 365, soonDays = 30): GroundDue {
  if (lastAt === undefined) return { state: 'never' }
  const dueAt = lastAt + intervalDays * DAY
  const daysLeft = Math.floor((dueAt - now) / DAY)
  const state: GroundDueState = now >= dueAt ? 'overdue' : daysLeft < soonDays ? 'soon' : 'ok'
  return { state, dueAt, daysLeft }
}

/** 每個接地點最近一次有效量測 */
export function latestGroundTests(tests: readonly GroundTest[]): Map<string, GroundTest> {
  const m = new Map<string, GroundTest>()
  for (const t of tests) {
    const cur = m.get(t.pointId)
    if (!cur || t.at > cur.at) m.set(t.pointId, t)
  }
  return m
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個量測編號：GR-年月日-流水號 */
export function nextGroundTestId(tests: readonly GroundTest[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `GR-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const t of tests) if (t.id.startsWith(prefix)) n = Math.max(n, Number(t.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
