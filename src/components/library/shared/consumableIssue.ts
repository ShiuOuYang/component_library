/**
 * consumableIssue - 耗材領用（ChptConsumableIssue 使用，也可在後端做同樣的檢查）
 *
 * 手套、刀片、烙鐵頭、擦拭布等耗材依人員、依期間（班別或天）限量領用；
 * 有些耗材要以舊換新（繳回用完的才能領新的）。
 */

export interface Consumable {
  /** 耗材條碼 */
  code: string
  name: string
  /** 單位 */
  unit?: string
  /** 每人每期間可領數量；不給為不限 */
  quota?: number
  /** 要以舊換新 */
  exchange?: boolean
}

export interface IssueRecord {
  id: string
  code: string
  /** 領用人 */
  person: string
  qty: number
  /** 領用時間（epoch 毫秒） */
  at: number
  /** 已繳回舊品 */
  returnedOld?: boolean
}

export type IssueRejectKind = 'unknown' | 'person' | 'quota'

const norm = (s: string): string => s.trim().toUpperCase()

/** 依條碼找耗材（不分大小寫） */
export function findConsumable(items: readonly Consumable[], code: string): Consumable | null {
  const key = norm(code)
  return items.find((i) => norm(i.code) === key) ?? null
}

/** 某人在期間內領了多少 */
export function issuedQty(records: readonly IssueRecord[], person: string, code: string, since = 0): number {
  const p = norm(person)
  const c = norm(code)
  return records.filter((r) => r.at >= since && norm(r.person) === p && norm(r.code) === c).reduce((n, r) => n + r.qty, 0)
}

/** 還可以領多少；不限量為 null */
export function quotaLeft(item: Consumable, records: readonly IssueRecord[], person: string, since = 0): number | null {
  if (item.quota === undefined || item.quota === null) return null
  return Math.max(0, item.quota - issuedQty(records, person, item.code, since))
}

/** 領用前的檢查 */
export function checkIssue(
  items: readonly Consumable[],
  records: readonly IssueRecord[],
  req: { person: string; code: string; qty?: number; since?: number },
): IssueRejectKind | null {
  if (!req.person.trim()) return 'person'
  const item = findConsumable(items, req.code)
  if (!item) return 'unknown'
  const left = quotaLeft(item, records, req.person, req.since ?? 0)
  if (left !== null && (req.qty ?? 1) > left) return 'quota'
  return null
}

/** 期間內各耗材的領用量與人數 */
export function summarizeIssues(records: readonly IssueRecord[], since = 0): { code: string; qty: number; people: number }[] {
  const map = new Map<string, { code: string; qty: number; people: Set<string> }>()
  for (const r of records) {
    if (r.at < since) continue
    const key = norm(r.code)
    const e = map.get(key) ?? { code: r.code, qty: 0, people: new Set<string>() }
    e.qty += r.qty
    e.people.add(norm(r.person))
    map.set(key, e)
  }
  return [...map.values()].map((e) => ({ code: e.code, qty: e.qty, people: e.people.size }))
}
