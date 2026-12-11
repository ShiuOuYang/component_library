/**
 * wasteLog - 廢棄物登錄（ChptWasteLog 使用，也可在後端做同樣的檢查與統計）
 *
 * 現場把廢棄物分類秤重登錄：有害廢棄物必須填清運聯單編號；
 * 依月份統計每一類的重量，與每月上限比較。
 */

export interface WasteCategory {
  code: string
  name: string
  /** 有害廢棄物：需要聯單編號 */
  hazardous?: boolean
  /** 每月上限（與 weight 同單位） */
  limit?: number
}

export interface WasteEntry {
  id: string
  category: string
  /** 重量 */
  weight: number
  /** 清運聯單編號（有害廢棄物必填） */
  manifest?: string
  /** 產出單位 */
  source?: string
  at: number
  by?: string
}

export interface WasteTotal {
  category: WasteCategory
  weight: number
  count: number
  /** 重量 / 上限；沒有上限時為 null */
  ratio: number | null
  over: boolean
}

export type WasteRejectKind = 'noCategory' | 'noWeight' | 'needManifest' | 'badManifest' | 'duplicateManifest'

const norm = (s: string): string => s.trim().toUpperCase()
const round = (n: number): number => Math.round(n * 1e6) / 1e6
const pad = (n: number): string => String(n).padStart(2, '0')

/** 預設的聯單編號格式：英數與連字號，至少 6 碼 */
export const DEFAULT_MANIFEST_PATTERN = /^[A-Z0-9][A-Z0-9-]{5,}$/i

/** 依代碼找分類（不分大小寫） */
export function findWasteCategory(categories: readonly WasteCategory[], code: string): WasteCategory | null {
  const key = norm(code)
  return categories.find((c) => norm(c.code) === key) ?? null
}

/** 時間所在月份，格式 YYYY-MM（本地時間） */
export function wasteMonth(at: number): string {
  const d = new Date(at)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

/** 某個月份（預設全部）每一類的重量與筆數 */
export function wasteTotals(categories: readonly WasteCategory[], entries: readonly WasteEntry[], month?: string): WasteTotal[] {
  const mine = month ? entries.filter((e) => wasteMonth(e.at) === month) : entries
  return categories.map((category) => {
    const list = mine.filter((e) => norm(e.category) === norm(category.code))
    const weight = round(list.reduce((n, e) => n + e.weight, 0))
    const ratio = category.limit ? weight / category.limit : null
    return { category, weight, count: list.length, ratio, over: ratio !== null && ratio > 1 + 1e-9 }
  })
}

/** 登錄前的檢查 */
export function checkWasteEntry(
  category: WasteCategory | null,
  weight: number | null | undefined,
  manifest: string | undefined,
  entries: readonly WasteEntry[] = [],
  pattern: RegExp = DEFAULT_MANIFEST_PATTERN,
): WasteRejectKind | null {
  if (!category) return 'noCategory'
  if (!weight || !Number.isFinite(weight) || weight <= 0) return 'noWeight'
  if (!category.hazardous) return null
  const m = (manifest ?? '').trim()
  if (!m) return 'needManifest'
  if (!pattern.test(m)) return 'badManifest'
  if (entries.some((e) => e.manifest && norm(e.manifest) === norm(m))) return 'duplicateManifest'
  return null
}

/** 合計重量（某個月份或全部） */
export function wasteGrandTotal(entries: readonly WasteEntry[], month?: string): number {
  return round((month ? entries.filter((e) => wasteMonth(e.at) === month) : entries).reduce((n, e) => n + e.weight, 0))
}
