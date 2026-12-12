/**
 * visitorLog - 訪客登記（ChptVisitorLog 使用，也可在後端做同樣的檢查）
 *
 * 訪客入廠時登記姓名、公司、受訪人並領取訪客證，確認看過安全須知；
 * 離廠時刷訪客證歸還。列出在廠訪客與停留時間，超過上限的標出來。
 */

export interface VisitorVisit {
  id: string
  name: string
  company?: string
  /** 受訪人 */
  host: string
  /** 訪客證號 */
  badge: string
  /** 來訪事由 */
  purpose?: string
  /** 已確認安全須知 */
  briefed: boolean
  inAt: number
  outAt?: number
}

export interface VisitorForm {
  name: string
  company?: string
  host: string
  badge: string
  purpose?: string
  briefed?: boolean
}

export interface VisitorSummary {
  onSite: number
  left: number
  /** 停留超過上限的在廠訪客 */
  overstay: number
}

export type VisitorRejectKind = 'noName' | 'noHost' | 'noBadge' | 'badgeInUse' | 'notBriefed' | 'unknownBadge'

const norm = (s: string): string => s.trim().toUpperCase()

/** 還在廠內的訪客 */
export function onSiteVisitors(visits: readonly VisitorVisit[]): VisitorVisit[] {
  return visits.filter((v) => v.outAt === undefined)
}

/** 依訪客證號找在廠訪客 */
export function findVisitorByBadge(visits: readonly VisitorVisit[], badge: string): VisitorVisit | null {
  const key = norm(badge)
  return onSiteVisitors(visits).find((v) => norm(v.badge) === key) ?? null
}

/** 停留分鐘（離廠的算到離廠時間） */
export function stayMinutes(visit: VisitorVisit, now: number): number {
  return Math.max(0, Math.floor(((visit.outAt ?? now) - visit.inAt) / 60_000))
}

/** 在廠且停留超過上限（maxStay 分鐘；0 表示不限） */
export function isOverstay(visit: VisitorVisit, now: number, maxStay: number): boolean {
  return maxStay > 0 && visit.outAt === undefined && stayMinutes(visit, now) >= maxStay
}

/** 入廠登記前的檢查 */
export function checkVisitorIn(visits: readonly VisitorVisit[], form: VisitorForm, requireBriefing = true): VisitorRejectKind | null {
  if (!form.name.trim()) return 'noName'
  if (!form.host.trim()) return 'noHost'
  if (!form.badge.trim()) return 'noBadge'
  if (findVisitorByBadge(visits, form.badge)) return 'badgeInUse'
  if (requireBriefing && !form.briefed) return 'notBriefed'
  return null
}

/** 在廠、已離廠、逾時人數 */
export function visitorSummary(visits: readonly VisitorVisit[], now: number, maxStay = 0): VisitorSummary {
  const here = onSiteVisitors(visits)
  return {
    onSite: here.length,
    left: visits.length - here.length,
    overstay: here.filter((v) => isOverstay(v, now, maxStay)).length,
  }
}
