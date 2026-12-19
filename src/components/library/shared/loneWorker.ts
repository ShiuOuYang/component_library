/**
 * 單獨作業定時回報：作業人員每隔固定分鐘回報平安，
 * 超過回報時間進入寬限期，寬限期過後仍未回報即升級警報；也可以主動求救。
 */

export interface LoneAlarm {
  kind: 'overdue' | 'panic'
  at: number
}

export interface LoneSession {
  id: string
  name: string
  location: string
  startedAt: number
  /** 回報間隔分鐘 */
  interval: number
  /** 每次回報平安的時間 */
  checks: number[]
  alarms: LoneAlarm[]
  endedAt?: number
  by?: string
}

export type LoneState = 'ok' | 'due' | 'overdue' | 'panic' | 'ended'

const MIN = 60_000

/** 最後一次回報（或開始）時間 */
export function loneLastCheck(s: LoneSession): number {
  return s.checks.length ? Math.max(s.startedAt, ...s.checks) : s.startedAt
}

/** 下次應回報時間 */
export function loneNextDue(s: LoneSession): number {
  return loneLastCheck(s) + s.interval * MIN
}

/** 距離應回報還有多少毫秒（已過為負數） */
export function loneRemaining(s: LoneSession, now = Date.now()): number {
  return loneNextDue(s) - now
}

/** 目前狀態：求救優先；過了應回報時間在寬限期內為 due，超過為 overdue */
export function loneState(s: LoneSession, now = Date.now(), graceMin = 5): LoneState {
  if (s.endedAt !== undefined) return 'ended'
  const last = loneLastCheck(s)
  if (s.alarms.some((a) => a.kind === 'panic' && a.at >= last)) return 'panic'
  const left = loneRemaining(s, now)
  if (left > 0) return 'ok'
  return -left <= graceMin * MIN ? 'due' : 'overdue'
}

/** 倒數或逾時顯示 m:ss（逾時前加 +） */
export function loneClock(ms: number): string {
  const s = Math.floor(Math.abs(ms) / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const pad = (n: number) => String(n).padStart(2, '0')
  const body = h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`
  return ms < 0 ? `+${body}` : body
}

export function nextLoneId(sessions: readonly LoneSession[], at = Date.now()): string {
  const d = new Date(at)
  const pad = (n: number) => String(n).padStart(2, '0')
  const prefix = `LW-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const x of sessions) if (x.id.startsWith(prefix)) n = Math.max(n, Number(x.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}

export type LoneRejectKind = 'noName' | 'noLocation' | 'notFound' | 'ended' | 'duplicate'
