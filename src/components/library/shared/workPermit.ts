/**
 * workPermit - 作業許可（ChptWorkPermit 使用，也可在後端做同樣的檢查）
 *
 * 動火、侷限空間、高架等危險作業開工前要開許可：逐項確認安全措施、
 * 氣體偵測讀值在範圍內、指派監視人，許可只在有效時間內生效，完工後關閉。
 */

export interface PermitCheck {
  id: string
  label: string
  hint?: string
}

export interface GasLimit {
  /** 例如 O2、LEL、H2S、CO */
  id: string
  label: string
  unit: string
  min?: number
  max?: number
}

export interface PermitTemplate {
  id: string
  name: string
  /** 開工前要確認的安全措施 */
  checks: PermitCheck[]
  /** 要偵測的氣體 */
  gases?: GasLimit[]
  /** 有效時數 */
  validHours: number
  /** 需要監視人（火警監視、侷限空間外看守） */
  needWatcher?: boolean
}

export interface PermitDraft {
  type: string
  location: string
  work: string
  /** 已確認的安全措施 id */
  checks: string[]
  gas: Record<string, number | null | undefined>
  watcher?: string
}

export type PermitStatus = 'active' | 'closed'

export interface WorkPermit {
  id: string
  type: string
  location: string
  work: string
  checks: string[]
  gas: Record<string, number>
  watcher?: string
  applicant?: string
  issuedAt: number
  expiresAt: number
  status: PermitStatus
  closedAt?: number
  closeNote?: string
}

export type PermitState = 'active' | 'expiring' | 'expired' | 'closed'

export type PermitRejectKind = 'noTemplate' | 'noLocation' | 'noWork' | 'checksIncomplete' | 'noGas' | 'gasOut' | 'noWatcher' | 'unknown'

const HOUR = 3_600_000
const MINUTE = 60_000
const pad = (n: number) => String(n).padStart(2, '0')

/** 讀值在範圍內 */
export function gasInRange(limit: GasLimit, value: number): boolean {
  if (limit.min !== undefined && value < limit.min) return false
  if (limit.max !== undefined && value > limit.max) return false
  return true
}

/** 範圍說明，例如 19.5–23.5 %、≤ 10 %LEL */
export function gasRangeText(limit: GasLimit): string {
  if (limit.min !== undefined && limit.max !== undefined) return `${limit.min}–${limit.max} ${limit.unit}`
  if (limit.max !== undefined) return `≤ ${limit.max} ${limit.unit}`
  if (limit.min !== undefined) return `≥ ${limit.min} ${limit.unit}`
  return limit.unit
}

/** 超出範圍的氣體 id */
export function gasFailures(template: PermitTemplate, gas: PermitDraft['gas']): string[] {
  return (template.gases ?? []).filter((g) => typeof gas[g.id] === 'number' && !gasInRange(g, gas[g.id] as number)).map((g) => g.id)
}

/** 開許可前的檢查 */
export function checkPermitIssue(template: PermitTemplate | null | undefined, draft: PermitDraft): PermitRejectKind | null {
  if (!template) return 'noTemplate'
  if (!draft.location.trim()) return 'noLocation'
  if (!draft.work.trim()) return 'noWork'
  if (template.checks.some((c) => !draft.checks.includes(c.id))) return 'checksIncomplete'
  const gases = template.gases ?? []
  if (gases.some((g) => typeof draft.gas[g.id] !== 'number' || !Number.isFinite(draft.gas[g.id]))) return 'noGas'
  if (gasFailures(template, draft.gas).length) return 'gasOut'
  if (template.needWatcher && !draft.watcher?.trim()) return 'noWatcher'
  return null
}

/** 到期時間 */
export function permitExpiresAt(template: PermitTemplate, issuedAt: number): number {
  return issuedAt + template.validHours * HOUR
}

/** 許可目前的狀態；warnMinutes 內到期為 expiring */
export function permitState(permit: WorkPermit, now = Date.now(), warnMinutes = 30): PermitState {
  if (permit.status === 'closed') return 'closed'
  if (now >= permit.expiresAt) return 'expired'
  if (permit.expiresAt - now <= warnMinutes * MINUTE) return 'expiring'
  return 'active'
}

/** 剩幾分鐘（負數為逾時分鐘數） */
export function permitMinutesLeft(permit: WorkPermit, now = Date.now()): number {
  const diff = permit.expiresAt - now
  return diff >= 0 ? Math.floor(diff / MINUTE) : -Math.ceil(-diff / MINUTE)
}

/** 下一個許可編號：PTW-YYMMDD-NN */
export function nextPermitId(permits: readonly WorkPermit[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `PTW-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  const max = permits.reduce((n, p) => (p.id.startsWith(prefix) ? Math.max(n, Number(p.id.slice(prefix.length)) || 0) : n), 0)
  return `${prefix}${pad(max + 1)}`
}

/** 各狀態件數 */
export function permitCounts(permits: readonly WorkPermit[], now = Date.now(), warnMinutes = 30): Record<PermitState, number> {
  const c: Record<PermitState, number> = { active: 0, expiring: 0, expired: 0, closed: 0 }
  for (const p of permits) c[permitState(p, now, warnMinutes)] += 1
  return c
}
