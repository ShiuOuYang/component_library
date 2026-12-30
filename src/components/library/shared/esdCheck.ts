/**
 * 靜電點檢（ChptEsdCheck）：進入 ESD 管制區前，人員在測試器上測手環、靜電鞋，
 * 通過後一段時間內有效（validFor），過期或沒通過就不能進站作業。
 *
 * 所有函式都是純函式。
 */

export type EsdTestKind = 'wrist' | 'foot'

export interface EsdRecord {
  /** 工號 */
  operator: string
  /** 姓名（顯示用） */
  name?: string
  /** 時間（epoch 毫秒） */
  at: number
  /** 各項測試結果 */
  results: Partial<Record<EsdTestKind, boolean>>
  /** 全部要測的項目都通過 */
  pass: boolean
}

/** none 沒測過、valid 有效、expiring 快過期、expired 已過期、failed 最後一次沒通過 */
export type EsdState = 'none' | 'valid' | 'expiring' | 'expired' | 'failed'

export interface EsdRule {
  /** 通過後有效多久（毫秒），預設 8 小時 */
  validFor?: number
  /** 剩下多久算快過期（毫秒），預設 30 分鐘 */
  soonMs?: number
}

export interface EsdStatus {
  operator: string
  state: EsdState
  /** 最後一次紀錄 */
  last: EsdRecord | null
  /** 最後一次通過的有效期限 */
  expiresAt: number | null
  /** 剩餘毫秒（沒有有效紀錄為 0） */
  remainingMs: number
}

/** 這次測試是否通過：要測的項目都有結果而且都是 true */
export function esdPass(results: Partial<Record<EsdTestKind, boolean>>, kinds: readonly EsdTestKind[]): boolean {
  return kinds.length > 0 && kinds.every((k) => results[k] === true)
}

const norm = (id: string): string => id.trim().toUpperCase()

export function esdStatus(records: readonly EsdRecord[], operator: string, now: number, rule: EsdRule = {}): EsdStatus {
  const key = norm(operator)
  let last: EsdRecord | null = null
  for (const r of records) if (norm(r.operator) === key && (!last || r.at >= last.at)) last = r
  return statusFrom(last, operator, now, rule)
}

/** 從最後一次的紀錄看現在的狀態 */
function statusFrom(last: EsdRecord | null, operator: string, now: number, rule: EsdRule): EsdStatus {
  const validFor = Math.max(0, rule.validFor ?? 8 * 3600_000)
  const soonMs = Math.max(0, rule.soonMs ?? 30 * 60_000)
  const id = operator.trim()
  if (!last) return { operator: id, state: 'none', last: null, expiresAt: null, remainingMs: 0 }
  if (!last.pass) return { operator: id, state: 'failed', last, expiresAt: null, remainingMs: 0 }
  const expiresAt = last.at + validFor
  const remainingMs = Math.max(0, expiresAt - now)
  const state: EsdState = remainingMs <= 0 ? 'expired' : remainingMs <= soonMs ? 'expiring' : 'valid'
  return { operator: id, state, last, expiresAt, remainingMs }
}

/** 能不能進站作業 */
export function esdAllowed(status: Pick<EsdStatus, 'state'>): boolean {
  return status.state === 'valid' || status.state === 'expiring'
}

/** 每個人最後一次的狀態（依最後測試時間，最新的在前） */
export function esdRoster(records: readonly EsdRecord[], now: number, rule: EsdRule = {}): EsdStatus[] {
  // ✅ 全部看一次就分好每個人的：每個人都從頭找一次的話，一千人要比一百萬次
  const people = new Map<string, { id: string; last: EsdRecord }>()
  for (const r of records) {
    const before = people.get(norm(r.operator))
    people.set(norm(r.operator), { id: r.operator, last: before && before.last.at > r.at ? before.last : r })
  }
  return [...people.values()].map(({ id, last }) => statusFrom(last, id, now, rule)).sort((a, b) => (b.last?.at ?? 0) - (a.last?.at ?? 0))
}
