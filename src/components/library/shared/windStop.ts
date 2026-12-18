/**
 * 起重及高處作業風速管制：以最近 10 分鐘的平均風速判斷，
 * 平均風速達停工值（預設 10 m/s）或任一筆瞬間風速達陣風停工值（預設 15 m/s）即停止作業；
 * 觸發停工後需連續 hold 分鐘（預設 10）未再觸發才可復工。平均達注意值（預設 7 m/s）時提醒。
 * 最新一筆讀值超過 stale 分鐘（預設 15）視為沒有資料。
 */

export interface WindReading {
  id: string
  at: number
  /** 平均風速 m/s */
  speed: number
  /** 瞬間風速 m/s */
  gust?: number
  by?: string
}

export interface WindLimits {
  caution: number
  stop: number
  gust: number
  /** 平均時間窗（分鐘） */
  window: number
  /** 停工後需維持未觸發的分鐘數 */
  hold: number
  /** 讀值過期分鐘數 */
  stale: number
}

export const WIND_LIMITS: WindLimits = { caution: 7, stop: 10, gust: 15, window: 10, hold: 10, stale: 15 }

export type WindState = 'noData' | 'normal' | 'caution' | 'stop'
export type WindTrigger = 'gust' | 'average'

export interface WindStatus {
  state: WindState
  /** 時間窗內平均 */
  avg: number | null
  /** 時間窗內最大瞬間風速（沒有 gust 時用 speed） */
  peak: number | null
  latest?: WindReading
  /** 最近一次觸發停工的時間 */
  lastTrigger?: number
  /** 最近一次停工的原因：瞬間風速或平均風速 */
  trigger?: WindTrigger
  /** 停工時最早可復工的時間 */
  resumeAt?: number
}

const M = 60_000

function inWindow(readings: readonly WindReading[], end: number, minutes: number): WindReading[] {
  return readings.filter((r) => r.at <= end && r.at > end - minutes * M)
}

/** 某時間點的時間窗平均 */
export function windAverage(readings: readonly WindReading[], at: number, minutes = WIND_LIMITS.window): number | null {
  const w = inWindow(readings, at, minutes)
  if (!w.length) return null
  return Math.round((w.reduce((s, r) => s + r.speed, 0) / w.length) * 10) / 10
}

/** 某筆讀值是否觸發停工 */
function triggers(readings: readonly WindReading[], r: WindReading, limits: WindLimits): WindTrigger | null {
  if ((r.gust ?? r.speed) >= limits.gust) return 'gust'
  const avg = windAverage(readings, r.at, limits.window)
  return avg !== null && avg >= limits.stop ? 'average' : null
}

/** 目前狀態 */
export function windStatus(readings: readonly WindReading[], now: number, limits: Partial<WindLimits> = {}): WindStatus {
  const L = { ...WIND_LIMITS, ...limits }
  const past = readings.filter((r) => r.at <= now).sort((a, b) => a.at - b.at)
  const latest = past[past.length - 1]
  let lastTrigger: number | undefined
  let trigger: WindTrigger | undefined
  for (const r of past) {
    const k = triggers(past, r, L)
    if (k) {
      lastTrigger = r.at
      trigger = k
    }
  }
  const w = inWindow(past, now, L.window)
  const avg = windAverage(past, now, L.window)
  const peak = w.length ? Math.max(...w.map((r) => r.gust ?? r.speed)) : null
  const base = { avg, peak, ...(latest ? { latest } : {}), ...(lastTrigger !== undefined ? { lastTrigger, trigger } : {}) }
  if (lastTrigger !== undefined && now - lastTrigger < L.hold * M) return { state: 'stop', ...base, resumeAt: lastTrigger + L.hold * M }
  if (!latest || now - latest.at > L.stale * M) return { state: 'noData', ...base }
  if (avg !== null && avg >= L.caution) return { state: 'caution', ...base }
  return { state: 'normal', ...base }
}

export type WindRejectKind = 'noSpeed' | 'gustBelowSpeed'

/** 新增讀值前檢查 */
export function checkWindReading(speed: number | null | undefined, gust?: number | null): WindRejectKind | null {
  if (typeof speed !== 'number' || !Number.isFinite(speed) || speed < 0) return 'noSpeed'
  if (typeof gust === 'number' && gust < speed) return 'gustBelowSpeed'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個讀值編號：WD-年月日-流水號 */
export function nextWindId(readings: readonly WindReading[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `WD-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of readings) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
