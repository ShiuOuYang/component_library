/**
 * 連續不良鎖機（ChptNgLock）：站別判定結果的停線規則。
 *
 * 連續 N 件不良、或最近 W 件裡不良達 M 件就鎖機，要主管確認原因後才能繼續做，
 * 避免機台或來料有問題時一路做出整批不良。
 * 鎖機狀態完全由「這次解鎖後的紀錄」算出來，重新整理後把紀錄接回去仍然是鎖住的。
 */

export interface NgRecord {
  /** 判定結果 */
  ok: boolean
  /** 時間（epoch 毫秒） */
  at: number
  /** 序號、條碼 */
  code?: string
  /** 不良原因 */
  reason?: string
}

export interface NgLockRule {
  /** 連續幾件不良鎖機；0 不用這條 */
  consecutive?: number
  /** 看最近幾件；0 不用這條 */
  window?: number
  /** 最近 window 件裡不良達幾件鎖機 */
  maxNg?: number
}

export type NgLockReason = 'consecutive' | 'rate'

export interface NgLockState {
  locked: boolean
  /** 觸發的規則；兩條同時成立時以 consecutive 為主 */
  reason: NgLockReason | null
  /** 結尾連續不良的件數 */
  streak: number
  /** 最近 window 件的不良數與件數 */
  windowNg: number
  windowSize: number
  /** 再幾件不良就鎖機；沒有任何規則時為 null */
  remaining: number | null
}

/** 結尾連續不良的件數 */
export function ngStreak(records: readonly NgRecord[]): number {
  let n = 0
  for (let i = records.length - 1; i >= 0 && !records[i].ok; i--) n++
  return n
}

/** 最近 size 件的不良數 */
export function windowStats(records: readonly NgRecord[], size: number): { ng: number; total: number } {
  if (size <= 0) return { ng: 0, total: 0 }
  const recent = records.slice(-size)
  return { ng: recent.filter((r) => !r.ok).length, total: recent.length }
}

/**
 * 依規則判斷是否鎖機。只要曾經在某一件達到條件就算鎖住（之後的紀錄不會讓它自己解開），
 * 所以傳進來的應該是「上次解鎖之後」的紀錄。
 */
export function evaluateNgLock(records: readonly NgRecord[], rule: NgLockRule): NgLockState {
  const consecutive = Math.max(0, Math.floor(rule.consecutive ?? 0))
  const size = Math.max(0, Math.floor(rule.window ?? 0))
  const maxNg = Math.max(0, Math.floor(rule.maxNg ?? 0))
  const useRate = size > 0 && maxNg > 0

  let reason: NgLockReason | null = null
  let streak = 0
  for (let i = 0; i < records.length && !reason; i++) {
    streak = records[i].ok ? 0 : streak + 1
    if (consecutive > 0 && streak >= consecutive) reason = 'consecutive'
    else if (useRate && !records[i].ok && windowStats(records.slice(0, i + 1), size).ng >= maxNg) reason = 'rate'
  }

  const tail = ngStreak(records)
  const win = windowStats(records, size)
  let remaining: number | null = null
  if (!reason) {
    const left: number[] = []
    if (consecutive > 0) left.push(consecutive - tail)
    if (useRate) left.push(maxNg - win.ng)
    remaining = left.length ? Math.max(1, Math.min(...left)) : null
  } else {
    remaining = 0
  }
  return { locked: reason !== null, reason, streak: tail, windowNg: win.ng, windowSize: win.total, remaining }
}

/** 解鎖後這一輪的良率（沒有紀錄為 null） */
export function runYield(records: readonly NgRecord[]): number | null {
  if (!records.length) return null
  return records.filter((r) => r.ok).length / records.length
}
