/**
 * dockQueue - 月台排隊（ChptDockQueue 使用，也可在後端做同樣的排序與統計）
 *
 * 貨車到廠報到後排隊；月台空出來時叫下一台可以停這個月台的車（收貨 / 出貨），
 * 車到位開始裝卸，完成後離開。統計等候時間與作業時間。
 */

export type DockKind = 'inbound' | 'outbound'
export type DockVisitStatus = 'waiting' | 'called' | 'docked' | 'done' | 'cancelled'

export interface Dock {
  id: string
  name: string
  /** 可以停的車種；預設兩種都可以 */
  kinds?: DockKind[]
  /** 暫停使用 */
  closed?: boolean
}

export interface DockVisit {
  id: string
  /** 車牌 */
  plate: string
  kind: DockKind
  /** 單號（ASN、出貨單） */
  ref?: string
  carrier?: string
  status: DockVisitStatus
  /** 指派的月台 */
  dock?: string
  arrivedAt: number
  calledAt?: number
  dockedAt?: number
  doneAt?: number
}

export interface DockSlot {
  dock: Dock
  visit: DockVisit | null
}

export interface DockStats {
  waiting: number
  /** 已叫號或作業中 */
  atDock: number
  done: number
  /** 平均等候分鐘（報到到叫號，已叫號的車） */
  avgWait: number | null
  /** 平均作業分鐘（到位到離開） */
  avgService: number | null
  /** 目前排最久的車已等幾分鐘 */
  longestWait: number | null
}

export type DockRejectKind = 'noPlate' | 'duplicate' | 'noTruck' | 'dockBusy'

const MIN = 60_000

/** 車牌正規化：去空白、轉大寫 */
export function normPlate(plate: string): string {
  return plate.replace(/\s+/g, '').toUpperCase()
}

/** 還沒離開、也沒取消的車 */
export function activeVisits(visits: readonly DockVisit[]): DockVisit[] {
  return visits.filter((v) => v.status !== 'done' && v.status !== 'cancelled')
}

/** 依報到時間排的等候隊伍 */
export function waitingQueue(visits: readonly DockVisit[]): DockVisit[] {
  return visits.filter((v) => v.status === 'waiting').sort((a, b) => a.arrivedAt - b.arrivedAt)
}

/** 依車牌找還在廠內的車 */
export function findActiveVisit(visits: readonly DockVisit[], plate: string): DockVisit | null {
  const key = normPlate(plate)
  return activeVisits(visits).find((v) => normPlate(v.plate) === key) ?? null
}

/** 月台可以停這種車 */
export function dockAccepts(dock: Dock, kind: DockKind): boolean {
  return !dock.closed && (!dock.kinds || dock.kinds.length === 0 || dock.kinds.includes(kind))
}

/** 每個月台目前停的（或叫到的）車 */
export function dockSlots(docks: readonly Dock[], visits: readonly DockVisit[]): DockSlot[] {
  const active = activeVisits(visits)
  return docks.map((dock) => ({ dock, visit: active.find((v) => v.dock === dock.id && (v.status === 'called' || v.status === 'docked')) ?? null }))
}

/** 這個月台下一台要叫的車：排最久、車種符合 */
export function nextForDock(dock: Dock, visits: readonly DockVisit[]): DockVisit | null {
  return waitingQueue(visits).find((v) => dockAccepts(dock, v.kind)) ?? null
}

/** 報到前的檢查 */
export function checkCheckIn(visits: readonly DockVisit[], plate: string): DockRejectKind | null {
  if (!normPlate(plate)) return 'noPlate'
  if (findActiveVisit(visits, plate)) return 'duplicate'
  return null
}

const avg = (ns: number[]): number | null => (ns.length ? Math.round((ns.reduce((a, b) => a + b, 0) / ns.length) * 10) / 10 : null)

/** 等候與作業時間統計（分鐘） */
export function dockStats(visits: readonly DockVisit[], now: number): DockStats {
  const queue = waitingQueue(visits)
  const waits = visits.filter((v) => v.calledAt !== undefined && v.status !== 'cancelled').map((v) => ((v.calledAt as number) - v.arrivedAt) / MIN)
  const services = visits.filter((v) => v.dockedAt !== undefined && v.doneAt !== undefined).map((v) => ((v.doneAt as number) - (v.dockedAt as number)) / MIN)
  return {
    waiting: queue.length,
    atDock: visits.filter((v) => v.status === 'called' || v.status === 'docked').length,
    done: visits.filter((v) => v.status === 'done').length,
    avgWait: avg(waits),
    avgService: avg(services),
    longestWait: queue.length ? Math.floor((now - queue[0].arrivedAt) / MIN) : null,
  }
}
