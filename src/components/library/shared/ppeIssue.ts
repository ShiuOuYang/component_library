/**
 * 防護具發放：依崗位應配的防護具與更換週期判斷該不該發，記錄尺寸與原因。
 */

export interface PpeItem {
  id: string
  name: string
  /** 更換週期（天） */
  lifeDays: number
  /** 有尺寸時發放要選尺寸 */
  sizes?: string[]
}

export interface PpeRole {
  id: string
  name: string
  /** 應配的防護具 id */
  items: string[]
}

export interface PpePerson {
  id: string
  name: string
  role: string
  /** 各防護具的慣用尺寸 */
  sizes?: Record<string, string>
}

/** 首次發放、到期更換、損壞、遺失 */
export type PpeReason = 'new' | 'due' | 'damaged' | 'lost'

export interface PpeIssueRecord {
  id: string
  at: number
  person: string
  item: string
  size?: string
  reason: PpeReason
  by?: string
}

export type PpeState = 'missing' | 'ok' | 'dueSoon' | 'due'

export interface PpeItemStatus {
  item: string
  state: PpeState
  last: PpeIssueRecord | null
  /** 下次更換日；沒領過時為 null */
  dueAt: number | null
  /** 距離更換日的天數（過期為負）；沒領過時為 null */
  daysLeft: number | null
}

export type PpeRejectKind = 'unknownPerson' | 'unknownItem' | 'notRequired' | 'noSize' | 'tooEarly'

const DAY = 86_400_000
const norm = (s: string) => s.trim().toUpperCase()

export function findPpePerson(people: readonly PpePerson[], code: string): PpePerson | null {
  const c = norm(code)
  return people.find((p) => norm(p.id) === c) ?? null
}

/** 這個人最近一次領這項防護具 */
export function lastPpeIssue(records: readonly PpeIssueRecord[], person: string, item: string): PpeIssueRecord | null {
  let best: PpeIssueRecord | null = null
  for (const r of records) if (r.person === person && r.item === item && (!best || r.at > best.at)) best = r
  return best
}

/** 這個人應配的各項防護具狀態 */
export function ppeStatus(
  person: PpePerson,
  roles: readonly PpeRole[],
  items: readonly PpeItem[],
  records: readonly PpeIssueRecord[],
  now = Date.now(),
  warnDays = 7,
): PpeItemStatus[] {
  const role = roles.find((r) => r.id === person.role)
  return (role?.items ?? [])
    .map((id) => items.find((i) => i.id === id))
    .filter((i): i is PpeItem => !!i)
    .map((item) => {
      const last = lastPpeIssue(records, person.id, item.id)
      if (!last) return { item: item.id, state: 'missing' as const, last: null, dueAt: null, daysLeft: null }
      const dueAt = last.at + item.lifeDays * DAY
      const diff = (dueAt - now) / DAY
      const daysLeft = diff >= 0 ? Math.ceil(diff) : -Math.ceil(-diff)
      const state: PpeState = now >= dueAt ? 'due' : daysLeft <= warnDays ? 'dueSoon' : 'ok'
      return { item: item.id, state, last, dueAt, daysLeft }
    })
}

/** 依目前狀態建議的發放原因 */
export function suggestPpeReason(state: PpeState): PpeReason {
  return state === 'missing' ? 'new' : state === 'ok' ? 'damaged' : 'due'
}

/** 發放前檢查；損壞與遺失可以提早換 */
export function checkPpeIssue(
  person: PpePerson | null,
  itemId: string,
  reason: PpeReason,
  size: string | undefined,
  roles: readonly PpeRole[],
  items: readonly PpeItem[],
  records: readonly PpeIssueRecord[],
  now = Date.now(),
): PpeRejectKind | null {
  if (!person) return 'unknownPerson'
  const item = items.find((i) => i.id === itemId)
  if (!item) return 'unknownItem'
  const role = roles.find((r) => r.id === person.role)
  if (!role?.items.includes(itemId)) return 'notRequired'
  if (item.sizes?.length && !(size && item.sizes.includes(size))) return 'noSize'
  if (reason === 'new' || reason === 'due') {
    const last = lastPpeIssue(records, person.id, itemId)
    if (last && now < last.at + item.lifeDays * DAY) return 'tooEarly'
  }
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個發放編號：PPE-年月日-流水號 */
export function nextPpeIssueId(records: readonly PpeIssueRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `PPE-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
