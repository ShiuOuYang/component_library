/**
 * 首件放行（ChptFirstArticle）：開線、換線或換班時先做一件，作業員自主檢查後送檢，品保核准才放行量產。
 * 退回時重做再送；狀態完全由紀錄推算，同一份紀錄可以給線邊與品保兩個畫面共用。
 *
 * 所有函式都是純函式。
 */

export interface FirstArticleRecord {
  id: string
  /** 放行對象，例如工單號或「線別-班別」 */
  key: string
  kind: 'submit' | 'approve' | 'reject'
  at: number
  /** 送檢人或判定人 */
  by?: string
  /** 第幾次送檢 */
  attempt: number
  /** 退回原因 */
  reason?: string
  note?: string
}

export type FirstArticleStatus = 'waiting' | 'submitted' | 'approved' | 'rejected'

export interface FirstArticleState {
  status: FirstArticleStatus
  /** 已送檢次數 */
  attempts: number
  /** 被退回次數 */
  rejects: number
  last: FirstArticleRecord | null
  /** 送檢到判定的時間（毫秒），尚未判定為 null */
  waitMs: number | null
}

function sameKey(a: string, b: string): boolean {
  return a.trim().toUpperCase() === b.trim().toUpperCase()
}

/** 這個放行對象的紀錄，舊到新 */
export function firstArticleHistory(records: readonly FirstArticleRecord[], key: string): FirstArticleRecord[] {
  return records.filter((r) => sameKey(r.key, key)).sort((a, b) => a.at - b.at)
}

export function firstArticleState(records: readonly FirstArticleRecord[], key: string): FirstArticleState {
  const list = firstArticleHistory(records, key)
  let status: FirstArticleStatus = 'waiting'
  let attempts = 0
  let rejects = 0
  let submittedAt: number | null = null
  let waitMs: number | null = null
  for (const r of list) {
    if (r.kind === 'submit') {
      attempts++
      status = 'submitted'
      submittedAt = r.at
      waitMs = null
    } else if (status === 'submitted') {
      if (r.kind === 'reject') rejects++
      status = r.kind === 'approve' ? 'approved' : 'rejected'
      waitMs = submittedAt === null ? null : r.at - submittedAt
    }
  }
  return { status, attempts, rejects, last: list.length ? list[list.length - 1]! : null, waitMs }
}

/** 能不能做這個動作：送檢只能在等待或退回後；核准與退回只能在送檢後 */
export function canFirstArticle(state: FirstArticleState, kind: FirstArticleRecord['kind']): boolean {
  if (kind === 'submit') return state.status === 'waiting' || state.status === 'rejected'
  return state.status === 'submitted'
}
