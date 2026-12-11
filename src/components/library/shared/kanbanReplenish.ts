/**
 * 看板補料（ChptKanbanReplenish）：線邊料箱空了，掃箱上的看板卡發出補料需求；
 * 倉庫送到時再掃一次（或按送達）結案。超過補料時限（leadTime）還沒送到算逾期。
 *
 * 同一張卡有未結案的需求時不重複叫料。所有函式都是純函式。
 */

export interface KanbanCard {
  /** 看板卡號（條碼內容） */
  id: string
  /** 料號 */
  part: string
  /** 品名 */
  name?: string
  /** 每箱數量 */
  qty?: number
  /** 線邊位置 */
  location?: string
}

export interface ReplenishRequest {
  /** 需求編號 */
  id: string
  cardId: string
  /** 叫料時間（epoch 毫秒） */
  at: number
  status: 'open' | 'delivered' | 'cancelled'
  /** 送達時間 */
  deliveredAt?: number
  /** 叫料人 */
  by?: string
  /** 送料人 */
  deliveredBy?: string
}

export type ReplenishState = 'waiting' | 'late' | 'delivered' | 'cancelled'

function sameCode(a: string, b: string): boolean {
  return a.trim().toUpperCase() === b.trim().toUpperCase()
}

export function findCard(cards: readonly KanbanCard[], code: string): KanbanCard | null {
  return cards.find((c) => sameCode(c.id, code)) ?? null
}

/** 這張卡未結案的需求 */
export function openRequest(requests: readonly ReplenishRequest[], cardId: string): ReplenishRequest | null {
  return requests.find((r) => r.status === 'open' && sameCode(r.cardId, cardId)) ?? null
}

export function replenishState(req: ReplenishRequest, now: number, leadTime: number): ReplenishState {
  if (req.status !== 'open') return req.status
  return now - req.at > leadTime ? 'late' : 'waiting'
}

/** 未結案的需求，最早叫料的在前 */
export function openRequests(requests: readonly ReplenishRequest[]): ReplenishRequest[] {
  return requests.filter((r) => r.status === 'open').sort((a, b) => a.at - b.at)
}

export interface ReplenishSummary {
  open: number
  late: number
  delivered: number
  /** 已送達的平均補料時間（毫秒）；沒有時為 null */
  avgLeadMs: number | null
}

export function summarizeReplenish(requests: readonly ReplenishRequest[], now: number, leadTime: number): ReplenishSummary {
  let open = 0
  let late = 0
  let delivered = 0
  let total = 0
  for (const r of requests) {
    if (r.status === 'open') {
      open++
      if (now - r.at > leadTime) late++
    } else if (r.status === 'delivered' && r.deliveredAt !== undefined) {
      delivered++
      total += r.deliveredAt - r.at
    }
  }
  return { open, late, delivered, avgLeadMs: delivered ? total / delivered : null }
}
