/**
 * lineClearance - 清線確認（ChptLineClearance 使用，也可單獨用在後端檢查）
 *
 * 換線前要確認上一張工單的物料、半成品、標籤都清走了：逐區確認清空，
 * 檢查時掃到的殘留物要登記並移除。一區在確認之後又掃到殘留，確認就失效，要移除後重新確認。
 */

export interface ClearanceArea {
  id: string
  /** 顯示名稱 */
  name: string
  /** 檢查重點（例如：料架、線邊倉、不良品盒） */
  hint?: string
}

export interface ClearanceConfirm {
  id: string
  type: 'confirm'
  /** 區域 id */
  area: string
  /** epoch ms */
  at: number
  by?: string
}

export interface ClearanceFinding {
  id: string
  type: 'found'
  /** 掃到的條碼 */
  code: string
  /** 在哪一區找到；null 為沒有指定 */
  area: string | null
  at: number
  by?: string
  /** 移除時間；沒有為還沒處理 */
  removedAt?: number
}

export type ClearanceEntry = ClearanceConfirm | ClearanceFinding

export type ClearanceAreaStatus = 'pending' | 'leftover' | 'clear'

export interface ClearanceAreaState {
  area: ClearanceArea
  status: ClearanceAreaStatus
  /** 還沒移除的殘留 */
  open: ClearanceFinding[]
  /** 有效的確認 */
  confirm: ClearanceConfirm | null
}

export interface ClearanceSummary {
  areas: number
  clearAreas: number
  /** 全部還沒移除的殘留（含沒有指定區域的） */
  openFindings: number
  /** 全部找到的殘留 */
  findings: number
  /** 每區都確認清空且沒有未處理的殘留 */
  done: boolean
}

const isFinding = (e: ClearanceEntry): e is ClearanceFinding => e.type === 'found'
const isConfirm = (e: ClearanceEntry): e is ClearanceConfirm => e.type === 'confirm'

/** 每一區的狀態 */
export function clearanceAreas(areas: readonly ClearanceArea[], entries: readonly ClearanceEntry[]): ClearanceAreaState[] {
  return areas.map((area) => {
    const found = entries.filter(isFinding).filter((f) => f.area === area.id)
    const open = found.filter((f) => f.removedAt === undefined)
    const confirms = entries.filter(isConfirm).filter((c) => c.area === area.id)
    const last = confirms.reduce<ClearanceConfirm | null>((m, c) => (!m || c.at >= m.at ? c : m), null)
    // 確認之後又找到殘留：確認失效
    const lastFound = found.reduce((m, f) => Math.max(m, f.at), -Infinity)
    const confirm = last && last.at >= lastFound ? last : null
    const status: ClearanceAreaStatus = open.length ? 'leftover' : confirm ? 'clear' : 'pending'
    return { area, status, open, confirm }
  })
}

/** 整體統計 */
export function summarizeClearance(areas: readonly ClearanceArea[], entries: readonly ClearanceEntry[]): ClearanceSummary {
  const states = clearanceAreas(areas, entries)
  const findings = entries.filter(isFinding)
  const openFindings = findings.filter((f) => f.removedAt === undefined).length
  const clearAreas = states.filter((s) => s.status === 'clear').length
  return {
    areas: areas.length,
    clearAreas,
    openFindings,
    findings: findings.length,
    done: areas.length > 0 && clearAreas === areas.length && openFindings === 0,
  }
}

/** 一區能不能確認清空：沒有未移除的殘留 */
export function canConfirmArea(entries: readonly ClearanceEntry[], area: string): boolean {
  return !entries.some((e) => isFinding(e) && e.area === area && e.removedAt === undefined)
}

/** 還沒移除的殘留 */
export function openFindings(entries: readonly ClearanceEntry[]): ClearanceFinding[] {
  return entries.filter(isFinding).filter((f) => f.removedAt === undefined)
}
