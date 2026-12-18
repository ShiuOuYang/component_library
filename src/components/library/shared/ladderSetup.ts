/**
 * 直梯／延伸梯架設檢查：由梯長與底距算出架設角度（4:1 原則約 75.5°），
 * 作為上下樓層通道時梯頂需高出上方平台至少 1 m，並逐項確認防滑、固定等現場條件。
 */

export const LADDER_ITEMS = ['feet', 'secured', 'condition', 'ground', 'clear'] as const
export type LadderItem = (typeof LADDER_ITEMS)[number]

export interface LadderLimits {
  /** 最小角度（度） */
  minAngle: number
  /** 最大角度（度） */
  maxAngle: number
  /** 梯頂高出平台最小值 m */
  extension: number
}

export const LADDER_LIMITS: LadderLimits = { minAngle: 70, maxAngle: 80, extension: 1 }
/** 4:1 原則的理想角度 */
export const LADDER_IDEAL_ANGLE = (Math.acos(0.25) * 180) / Math.PI

export interface LadderGeometry {
  /** 與地面夾角（度） */
  angle: number
  /** 梯頂高度 m */
  height: number
  /** 高出平台 m；沒有平台時為 null */
  extension: number | null
}

export interface LadderCheck {
  id: string
  location: string
  at: number
  /** 梯長 m（底部到靠牆支點） */
  length: number
  /** 底距 m（梯腳到牆） */
  base: number
  /** 上方平台高度 m */
  landing?: number
  angle: number
  extension?: number
  items: Record<LadderItem, boolean>
  pass: boolean
  /** 不合格原因 */
  issues: LadderIssue[]
  by?: string
}

export type LadderIssue = 'tooSteep' | 'tooShallow' | 'shortTop' | LadderItem

const r1 = (v: number) => Math.round(v * 10) / 10
const r2 = (v: number) => Math.round(v * 100) / 100

/** 由梯長與底距計算角度與高度；幾何不合理時回傳 null */
export function ladderGeometry(length: number, base: number, landing?: number | null): LadderGeometry | null {
  if (!(length > 0) || !(base > 0) || base >= length) return null
  const angle = r1((Math.acos(base / length) * 180) / Math.PI)
  const height = Math.sqrt(length * length - base * base)
  return { angle, height: r2(height), extension: landing != null && landing > 0 ? r2(height - landing) : null }
}

/** 某梯長建議的底距範圍與理想值 */
export function ladderBaseRange(length: number, limits: LadderLimits = LADDER_LIMITS): { min: number; ideal: number; max: number } {
  const at = (deg: number) => r2(length * Math.cos((deg * Math.PI) / 180))
  return { min: at(limits.maxAngle), ideal: r2(length / 4), max: at(limits.minAngle) }
}

/** 列出不合格原因 */
export function ladderIssues(g: LadderGeometry, items: Partial<Record<LadderItem, boolean>>, limits: LadderLimits = LADDER_LIMITS): LadderIssue[] {
  const out: LadderIssue[] = []
  if (g.angle > limits.maxAngle) out.push('tooSteep')
  if (g.angle < limits.minAngle) out.push('tooShallow')
  if (g.extension !== null && g.extension < limits.extension) out.push('shortTop')
  for (const k of LADDER_ITEMS) if (!items[k]) out.push(k)
  return out
}

export type LadderRejectKind = 'noLocation' | 'noGeometry'

const pad = (n: number) => String(n).padStart(2, '0')

export function nextLadderId(checks: readonly LadderCheck[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `LD-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const c of checks) if (c.id.startsWith(prefix)) n = Math.max(n, Number(c.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
