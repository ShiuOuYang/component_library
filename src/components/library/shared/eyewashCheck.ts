/**
 * 緊急洗眼器／沖淋設備每週檢查（參考 ANSI Z358.1）：
 * 每週啟動一次讓水流到清澈；水溫應為微溫 16–38 °C；洗眼器流量至少 1.5 L/min、沖淋至少 75.7 L/min；
 * 通道無阻擋、標示清楚、防塵蓋在位、無滲漏。超過檢查週期未檢查即逾期。
 */

export type EwKind = 'eyewash' | 'shower' | 'combo'
export const EW_ITEMS = ['activated', 'clearWater', 'unobstructed', 'signage', 'covers', 'noLeak'] as const
export type EwItem = (typeof EW_ITEMS)[number]

export interface EwStation {
  id: string
  name: string
  kind: EwKind
  location?: string
}

export interface EwRecord {
  id: string
  at: number
  station: string
  /** 未通過的項目 */
  failed: EwItem[]
  temp?: number
  flow?: number
  pass: boolean
  note?: string
  by?: string
}

export type EwStatus = 'never' | 'ok' | 'dueSoon' | 'overdue' | 'failed'
export type EwMeasureIssue = 'tooCold' | 'tooHot' | 'lowFlow'
export type EwRejectKind = 'noStation' | 'unchecked'

export const EW_TEMP = { min: 16, max: 38 } as const
/** 最低流量 L/min；combo 以沖淋為準 */
export const EW_MIN_FLOW: Record<EwKind, number> = { eyewash: 1.5, shower: 75.7, combo: 75.7 }

/** 量測值的問題 */
export function ewMeasureIssues(kind: EwKind, temp?: number | null, flow?: number | null): EwMeasureIssue[] {
  const out: EwMeasureIssue[] = []
  if (typeof temp === 'number') {
    if (temp < EW_TEMP.min) out.push('tooCold')
    else if (temp > EW_TEMP.max) out.push('tooHot')
  }
  if (typeof flow === 'number' && flow < EW_MIN_FLOW[kind]) out.push('lowFlow')
  return out
}

/** 某站最新一筆紀錄 */
export function ewLatest(records: readonly EwRecord[], station: string): EwRecord | undefined {
  let latest: EwRecord | undefined
  for (const r of records) if (r.station === station && (!latest || r.at > latest.at)) latest = r
  return latest
}

/** 某站狀態；dueSoon 為到期前一天內 */
export function ewStatus(records: readonly EwRecord[], station: string, now: number, intervalDays = 7): { status: EwStatus; latest?: EwRecord; due?: number } {
  const latest = ewLatest(records, station)
  if (!latest) return { status: 'never' }
  const due = latest.at + intervalDays * 86_400_000
  if (!latest.pass) return { status: 'failed', latest, due }
  if (now > due) return { status: 'overdue', latest, due }
  if (due - now <= 86_400_000) return { status: 'dueSoon', latest, due }
  return { status: 'ok', latest, due }
}

/** 記錄前檢查：每個項目都要勾選通過或不通過 */
export function checkEwRecord(station: EwStation | undefined, marks: Partial<Record<EwItem, boolean>>): EwRejectKind | null {
  if (!station) return 'noStation'
  if (EW_ITEMS.some((k) => typeof marks[k] !== 'boolean')) return 'unchecked'
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個檢查編號：EW-年月日-流水號 */
export function nextEwId(records: readonly EwRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `EW-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}
