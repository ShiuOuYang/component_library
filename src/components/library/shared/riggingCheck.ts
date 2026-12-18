/**
 * 吊掛計算：依吊索支數與吊角（吊索與水平面的夾角）算出每支吊索受力，
 * 與吊具額定荷重（WLL）、檢查有效期與吊車額定荷重比對。
 * 三支或四支吊索預設只算兩支受力（保守做法，因為吊點高低不一時不會平均分擔）。
 */

export interface RigSling {
  id: string
  name: string
  /** 單支額定荷重（kg，垂直吊掛時） */
  wll: number
  /** 檢查有效期限（毫秒）；不給時不檢查 */
  inspectedUntil?: number
}

export interface RigPlan {
  /** 吊物重量（kg） */
  load: number
  /** 吊具、吊鉤等附加重量（kg） */
  riggingWeight?: number
  /** 吊索支數 1–4 */
  legs: number
  /** 吊角（度，與水平面的夾角）；單支垂直吊掛為 90 */
  angle: number
}

export type RigAngleState = 'good' | 'caution' | 'poor' | 'invalid'

export interface RigResult {
  /** 承受荷重的吊索支數 */
  bearingLegs: number
  /** 角度係數 1 / sin θ，取兩位小數 */
  factor: number
  /** 每支吊索受力（kg，取整數） */
  tension: number
  /** 吊車總荷重（吊物 + 吊具） */
  hookLoad: number
  angleState: RigAngleState
}

export type RigRejectKind = 'noLoad' | 'noSling' | 'angleTooLow' | 'slingExpired' | 'slingOverload' | 'craneOverload'

export interface RigRecord {
  id: string
  at: number
  load: number
  riggingWeight: number
  legs: number
  angle: number
  sling: string
  slingName: string
  tension: number
  /** 吊索使用率（tension / wll），取三位小數 */
  utilization: number
  hookLoad: number
  note?: string
  by?: string
}

/** 吊角狀態：≥ 60° 良好、45–60° 注意、30–45° 不佳、< 30° 不可吊 */
export function rigAngleState(angle: number): RigAngleState {
  if (!Number.isFinite(angle) || angle < 30 || angle > 90) return 'invalid'
  if (angle >= 60) return 'good'
  if (angle >= 45) return 'caution'
  return 'poor'
}

/** 承受荷重的吊索支數 */
export function rigBearingLegs(legs: number, conservative = true): number {
  const n = Math.max(1, Math.min(4, Math.floor(legs) || 1))
  return conservative && n > 2 ? 2 : n
}

/** 吊掛計算 */
export function rigCalc(plan: RigPlan, conservative = true): RigResult {
  const bearingLegs = rigBearingLegs(plan.legs, conservative)
  const angle = bearingLegs === 1 ? 90 : plan.angle
  const sin = Math.sin((angle * Math.PI) / 180)
  const factor = sin > 0 ? 1 / sin : Infinity
  const load = Math.max(0, plan.load || 0)
  const hookLoad = load + Math.max(0, plan.riggingWeight || 0)
  return {
    bearingLegs,
    factor: Math.round(factor * 100) / 100,
    tension: Math.round((load / bearingLegs) * factor),
    hookLoad,
    angleState: bearingLegs === 1 ? 'good' : rigAngleState(plan.angle),
  }
}

/** 吊掛前檢查 */
export function checkRig(plan: RigPlan, sling: RigSling | undefined, opts: { craneWll?: number; now?: number; conservative?: boolean } = {}): RigRejectKind | null {
  if (!Number.isFinite(plan.load) || plan.load <= 0) return 'noLoad'
  if (!sling) return 'noSling'
  const r = rigCalc(plan, opts.conservative ?? true)
  if (r.angleState === 'invalid') return 'angleTooLow'
  if (sling.inspectedUntil !== undefined && sling.inspectedUntil < (opts.now ?? Date.now())) return 'slingExpired'
  if (r.tension > sling.wll) return 'slingOverload'
  if (opts.craneWll !== undefined && r.hookLoad > opts.craneWll) return 'craneOverload'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個吊掛紀錄編號：RG-年月日-流水號 */
export function nextRigId(records: readonly RigRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `RG-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
