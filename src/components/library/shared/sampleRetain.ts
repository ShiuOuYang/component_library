/**
 * sampleRetain - 留樣登記（ChptSampleRetain 使用，也可在後端做同樣的計算）
 *
 * 每批出貨或生產時留存樣品，記錄放在哪個儲位、保存到哪一天；
 * 客訴或追溯時依批號找樣品，過了保存期限的列為待銷毀。
 * 日期一律是 YYYY-MM-DD（當地日期），比較時以天為單位。
 */

export interface RetainSample {
  id: string
  /** 批號 */
  lot: string
  /** 料號 */
  part?: string
  /** 儲位 */
  location: string
  /** 留樣日期 */
  retainedAt: string
  /** 保存到這一天（含） */
  until: string
  qty?: number
  /** 登記人 */
  by?: string
  /** 銷毀日期 */
  disposedAt?: string
  disposedBy?: string
}

export type RetainStatus = 'kept' | 'dueSoon' | 'due' | 'disposed'

export type RetainRejectKind = 'duplicate' | 'location'

/** ChptSampleRetain 的模式：登記、查詢、待銷毀 */
export type RetainMode = 'register' | 'lookup' | 'due'

export interface RetainSummary {
  /** 保存中（含快到期） */
  kept: number
  dueSoon: number
  /** 已過期待銷毀 */
  due: number
  disposed: number
}

const DAY = 86_400_000
const pad = (n: number): string => String(n).padStart(2, '0')
const norm = (s: string): string => s.trim().toUpperCase()

function dayNumber(date: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  if (!m) return null
  return Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!) / DAY
}

/** 當地日期 YYYY-MM-DD */
export function toDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** 日期加幾天 */
export function addDays(date: string, days: number): string {
  const n = dayNumber(date)
  if (n === null) return date
  const d = new Date((n + Math.round(days)) * DAY)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

/** 離保存期限還有幾天（今天到期為 0，過期為負數） */
export function daysLeft(sample: RetainSample, today: string): number {
  const a = dayNumber(today)
  const b = dayNumber(sample.until)
  if (a === null || b === null) return 0
  return b - a
}

/** 留樣狀態：until 當天仍算保存中，隔天起待銷毀 */
export function retainStatus(sample: RetainSample, today: string, dueSoonDays = 30): RetainStatus {
  if (sample.disposedAt) return 'disposed'
  const left = daysLeft(sample, today)
  if (left < 0) return 'due'
  if (left <= dueSoonDays) return 'dueSoon'
  return 'kept'
}

/** 依批號找留樣（不分大小寫，最新的在前） */
export function findRetained(samples: readonly RetainSample[], lot: string): RetainSample[] {
  const key = norm(lot)
  return samples.filter((s) => norm(s.lot) === key).sort((a, b) => (a.retainedAt < b.retainedAt ? 1 : a.retainedAt > b.retainedAt ? -1 : 0))
}

/** 待銷毀（已過保存期限、尚未銷毀），最早到期的在前 */
export function dueForDisposal(samples: readonly RetainSample[], today: string): RetainSample[] {
  return samples.filter((s) => retainStatus(s, today) === 'due').sort((a, b) => (a.until < b.until ? -1 : a.until > b.until ? 1 : 0))
}

/**
 * 登記前的檢查
 * - duplicate：同一批已經有保存中的留樣（allowMultiple 為 true 時不檢查）
 * - location：限定儲位時，掃到的不在清單內
 */
export function checkRetain(
  samples: readonly RetainSample[],
  lot: string,
  location: string | null,
  rules: { locations?: readonly string[] | null; allowMultiple?: boolean } = {},
): RetainRejectKind | null {
  if (!rules.allowMultiple && samples.some((s) => !s.disposedAt && norm(s.lot) === norm(lot))) return 'duplicate'
  if (location !== null && rules.locations && rules.locations.length && !rules.locations.some((l) => norm(l) === norm(location))) return 'location'
  return null
}

/** 統計 */
export function summarizeRetain(samples: readonly RetainSample[], today: string, dueSoonDays = 30): RetainSummary {
  const out: RetainSummary = { kept: 0, dueSoon: 0, due: 0, disposed: 0 }
  for (const s of samples) {
    const st = retainStatus(s, today, dueSoonDays)
    if (st === 'kept' || st === 'dueSoon') out.kept += 1
    if (st === 'dueSoon') out.dueSoon += 1
    if (st === 'due') out.due += 1
    if (st === 'disposed') out.disposed += 1
  }
  return out
}
