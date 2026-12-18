/**
 * 動火後火警監視：動火作業結束後指派監火人留守一段時間（預設 60 分鐘），
 * 期間每個巡查間隔（預設 15 分鐘）內都要巡查一次；時間到且每個間隔都有巡查才能結案。
 * 漏掉的間隔無法補，只能重新計時；發現異常處理後也要重新計時。
 */

export interface FwCheck {
  at: number
  by?: string
}

export interface FwAlarm {
  at: number
  note: string
  resolvedAt?: number
}

export interface FwWatch {
  id: string
  location: string
  /** 作業許可編號 */
  permit?: string
  watcher: string
  /** 開始監視（動火結束）的時間 */
  startedAt: number
  checks: FwCheck[]
  /** 重新計時次數 */
  restarts: number
  alarm?: FwAlarm
  closedAt?: number
  by?: string
}

export interface FwOptions {
  /** 監視分鐘數 */
  duration?: number
  /** 巡查間隔分鐘數 */
  interval?: number
  /** 每個間隔結束後的寬限分鐘數 */
  grace?: number
}

export type FwState = 'watching' | 'checkDue' | 'canClose' | 'alarm' | 'closed'
export type FwWindowState = 'done' | 'open' | 'missed' | 'pending'
export type FwRejectKind = 'noLocation' | 'noWatcher' | 'alarmOpen' | 'notElapsed' | 'checksMissing' | 'closed'

const MIN = 60_000
const opt = (o: FwOptions = {}) => ({ duration: o.duration ?? 60, interval: o.interval ?? 15, grace: o.grace ?? 2 })

/** 巡查窗口數 */
export function fwWindowCount(o: FwOptions = {}): number {
  const { duration, interval } = opt(o)
  return Math.max(1, Math.ceil(duration / interval))
}

/** 各窗口狀態：done 已巡查、open 進行中、missed 已過寬限仍未巡查、pending 還沒到 */
export function fwWindows(watch: Pick<FwWatch, 'startedAt' | 'checks'>, now: number, o: FwOptions = {}): FwWindowState[] {
  const { duration, interval, grace } = opt(o)
  const n = fwWindowCount(o)
  // 每次巡查只算給一個間隔：依序讓每個間隔取用最早一筆還沒用過的巡查
  const times = watch.checks.map((c) => c.at).sort((a, b) => a - b)
  const used = new Set<number>()
  const out: FwWindowState[] = []
  for (let i = 0; i < n; i++) {
    const from = watch.startedAt + i * interval * MIN
    const to = watch.startedAt + Math.min((i + 1) * interval, duration) * MIN
    const k = times.findIndex((at, j) => !used.has(j) && at > from && at <= to + grace * MIN)
    if (k >= 0) used.add(k)
    const done = k >= 0
    out.push(done ? 'done' : now > to + grace * MIN ? 'missed' : now > from ? 'open' : 'pending')
  }
  return out
}

/** 下一次巡查的截止時間（窗口結束）；都巡查過時為 null */
export function fwNextDue(watch: Pick<FwWatch, 'startedAt' | 'checks'>, now: number, o: FwOptions = {}): number | null {
  const { duration, interval } = opt(o)
  const i = fwWindows(watch, now, o).findIndex((w) => w === 'open' || w === 'pending' || w === 'missed')
  return i < 0 ? null : watch.startedAt + Math.min((i + 1) * interval, duration) * MIN
}

/** 結案前檢查 */
export function checkFwClose(watch: FwWatch, now: number, o: FwOptions = {}): FwRejectKind | null {
  if (watch.closedAt !== undefined) return 'closed'
  if (watch.alarm && watch.alarm.resolvedAt === undefined) return 'alarmOpen'
  if (now < watch.startedAt + opt(o).duration * MIN) return 'notElapsed'
  if (fwWindows(watch, now, o).some((w) => w !== 'done')) return 'checksMissing'
  return null
}

/** 監視狀態 */
export function fwState(watch: FwWatch, now: number, o: FwOptions = {}): FwState {
  if (watch.closedAt !== undefined) return 'closed'
  if (watch.alarm && watch.alarm.resolvedAt === undefined) return 'alarm'
  const kind = checkFwClose(watch, now, o)
  if (!kind) return 'canClose'
  return fwWindows(watch, now, o).includes('missed') ? 'checkDue' : 'watching'
}

/** 開始監視前檢查 */
export function checkFwStart(draft: { location: string; watcher: string }): FwRejectKind | null {
  if (!draft.location.trim()) return 'noLocation'
  if (!draft.watcher.trim()) return 'noWatcher'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個監視編號：FW-年月日-流水號 */
export function nextFwId(watches: readonly FwWatch[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `FW-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const w of watches) if (w.id.startsWith(prefix)) n = Math.max(n, Number(w.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(2, '0')
}
