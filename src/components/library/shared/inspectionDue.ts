/**
 * 巡檢時機（ChptInspectionDue）：「每做 N 件或每隔 T 分鐘，先到者」要抽檢一次。
 *
 * 從上一次檢驗之後的產出數與經過時間，算出離下一次還有多少、是否已經到期或逾期。
 * 只存上次檢驗的時間點與當時的累計產量，重新整理後接回來仍然正確。
 */

export interface InspectionRule {
  /** 每做幾件檢驗一次；0 不用這條 */
  everyQty?: number
  /** 每隔幾毫秒檢驗一次；0 不用這條 */
  everyMs?: number
  /** 到期後再超過多久（毫秒）、多少件仍未檢驗算逾期；預設 0（一超過就逾期） */
  graceMs?: number
  graceQty?: number
}

export interface InspectionAnchor {
  /** 上次檢驗的時間（epoch 毫秒） */
  at: number
  /** 上次檢驗時的累計產量 */
  qty: number
}

export type InspectionState = 'ok' | 'soon' | 'due' | 'overdue'

export interface InspectionStatus {
  state: InspectionState
  /** 上次檢驗後做了幾件、過了多久 */
  sinceQty: number
  sinceMs: number
  /** 還剩幾件、多久到期（已到期為 0 或負數）；沒有該規則為 null */
  qtyLeft: number | null
  msLeft: number | null
  /** 哪一條先到：數量或時間 */
  trigger: 'qty' | 'time' | null
  /** 進度 0–1（取兩條中比較接近的） */
  ratio: number
}

/**
 * soonRatio：進度超過這個比例算「快到了」（預設 0.8）。
 */
export function inspectionStatus(rule: InspectionRule, anchor: InspectionAnchor, qty: number, now: number, soonRatio = 0.8): InspectionStatus {
  const everyQty = Math.max(0, rule.everyQty ?? 0)
  const everyMs = Math.max(0, rule.everyMs ?? 0)
  const sinceQty = Math.max(0, qty - anchor.qty)
  const sinceMs = Math.max(0, now - anchor.at)
  const qtyLeft = everyQty > 0 ? everyQty - sinceQty : null
  const msLeft = everyMs > 0 ? everyMs - sinceMs : null
  const qtyRatio = everyQty > 0 ? sinceQty / everyQty : 0
  const timeRatio = everyMs > 0 ? sinceMs / everyMs : 0
  const ratio = Math.max(qtyRatio, timeRatio)
  let trigger: InspectionStatus['trigger'] = null
  if (everyQty > 0 || everyMs > 0) trigger = qtyRatio >= timeRatio && everyQty > 0 ? 'qty' : everyMs > 0 ? 'time' : 'qty'

  let state: InspectionState = 'ok'
  const qtyDue = qtyLeft !== null && qtyLeft <= 0
  const timeDue = msLeft !== null && msLeft <= 0
  if (qtyDue || timeDue) {
    const qtyOver = qtyLeft !== null && -qtyLeft > Math.max(0, rule.graceQty ?? 0)
    const timeOver = msLeft !== null && -msLeft > Math.max(0, rule.graceMs ?? 0)
    state = qtyOver || timeOver ? 'overdue' : 'due'
  } else if (ratio >= soonRatio) state = 'soon'

  return { state, sinceQty, sinceMs, qtyLeft, msLeft, trigger, ratio: Math.min(1, ratio) }
}

/** 記一次檢驗：回傳新的基準點 */
export function markInspected(qty: number, now: number): InspectionAnchor {
  return { at: now, qty }
}
