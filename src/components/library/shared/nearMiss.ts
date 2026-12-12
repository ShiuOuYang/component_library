/**
 * nearMiss - 虛驚事件回報（ChptNearMiss 使用，也可在後端做同樣的檢查）
 *
 * 現場人員回報「差點出事」的事件：地點、類別、嚴重度、經過與當下處置；
 * 依嚴重度給改善期限，追蹤 未處理 → 已改善 → 結案，逾期標示。
 */

export type NearMissSeverity = 'low' | 'medium' | 'high'
export type NearMissStatus = 'open' | 'actioned' | 'closed'

export interface NearMissCategory {
  id: string
  label: string
}

export interface NearMissDraft {
  location: string
  category: string
  severity: NearMissSeverity
  description: string
  /** 當下的處置 */
  immediate?: string
  /** 匿名回報 */
  anonymous?: boolean
}

export interface NearMissReport extends NearMissDraft {
  id: string
  at: number
  status: NearMissStatus
  /** 改善期限 */
  dueAt: number
  reporter?: string
  /** 改善對策 */
  action?: string
  actionAt?: number
  closedAt?: number
  closedBy?: string
}

export interface NearMissSummary {
  open: number
  actioned: number
  closed: number
  overdue: number
  /** 未結案的嚴重事件 */
  high: number
}

export type NearMissRejectKind = 'noLocation' | 'noCategory' | 'noDescription' | 'noAction' | 'notActioned' | 'unknown'

/** 各嚴重度的改善天數 */
export const DEFAULT_NEAR_MISS_DUE_DAYS: Readonly<Record<NearMissSeverity, number>> = { low: 14, medium: 7, high: 3 }

const DAY = 86_400_000
const pad = (n: number) => String(n).padStart(2, '0')

/** 改善期限：回報當天的結束再加上天數 */
export function nearMissDueAt(at: number, severity: NearMissSeverity, days: Readonly<Record<NearMissSeverity, number>> = DEFAULT_NEAR_MISS_DUE_DAYS): number {
  const d = new Date(at)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days[severity], 23, 59, 59, 999).getTime()
}

/** 送出前的檢查 */
export function checkNearMiss(draft: Partial<NearMissDraft>, minLength = 5): NearMissRejectKind | null {
  if (!draft.location?.trim()) return 'noLocation'
  if (!draft.category?.trim()) return 'noCategory'
  if ((draft.description?.trim().length ?? 0) < minLength) return 'noDescription'
  return null
}

/** 逾期：還沒結案且超過期限（已改善待結案不算逾期） */
export function nearMissOverdue(report: NearMissReport, now = Date.now()): boolean {
  return report.status === 'open' && now > report.dueAt
}

/** 剩幾天到期（負數為逾期天數） */
export function nearMissDaysLeft(report: NearMissReport, now = Date.now()): number {
  const diff = report.dueAt - now
  return diff >= 0 ? Math.ceil(diff / DAY) : -Math.ceil(-diff / DAY)
}

/** 統計 */
export function nearMissSummary(reports: readonly NearMissReport[], now = Date.now()): NearMissSummary {
  const s: NearMissSummary = { open: 0, actioned: 0, closed: 0, overdue: 0, high: 0 }
  for (const r of reports) {
    s[r.status] += 1
    if (nearMissOverdue(r, now)) s.overdue += 1
    if (r.severity === 'high' && r.status !== 'closed') s.high += 1
  }
  return s
}

/** 下一個編號：NM-YYMMDD-NN（同一天流水號） */
export function nextNearMissId(reports: readonly NearMissReport[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `NM-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  const max = reports.reduce((n, r) => (r.id.startsWith(prefix) ? Math.max(n, Number(r.id.slice(prefix.length)) || 0) : n), 0)
  return `${prefix}${pad(max + 1)}`
}

/** 改變狀態前的檢查 */
export function checkNearMissStatus(report: NearMissReport | null | undefined, status: NearMissStatus, note = ''): NearMissRejectKind | null {
  if (!report) return 'unknown'
  if (status === 'actioned' && !note.trim()) return 'noAction'
  if (status === 'closed' && report.status !== 'actioned') return 'notActioned'
  return null
}
