/**
 * stockCount — 盤點差異計算
 *
 * 帳面數量（systemQty）和實盤數量比對：相符、容差內、盤盈（實盤多）、盤虧（實盤少）、未盤。
 * 容差可以給絕對數量（abs）或百分比（percent），兩個都給時任一符合就算容差內。
 */

export interface StockItem {
  /** 料號（唯一） */
  code: string
  name?: string
  /** 儲位 */
  location?: string
  /** 帳面數量 */
  systemQty: number
  unit?: string
  /** 其他可以掃到這個料的條碼（箱碼、供應商料號） */
  barcodes?: string[]
}

/** 料號 → 實盤數量（null 或沒有表示未盤） */
export type StockCounts = Record<string, number | null | undefined>

export interface StockTolerance {
  /** 差異絕對值不超過這個數量 */
  abs?: number
  /** 差異不超過帳面數量的百分之幾 */
  percent?: number
}

export type StockCountStatus = 'pending' | 'match' | 'within' | 'over' | 'short'

export interface StockVariance {
  status: StockCountStatus
  /** 實盤 − 帳面；未盤為 null */
  diff: number | null
  /** 差異百分比（帳面為 0 時：實盤也 0 為 0，否則 Infinity）；未盤為 null */
  percent: number | null
}

const EPS = 1e-9

/** 單一品項的差異 */
export function stockVariance(systemQty: number, counted: number | null | undefined, tolerance: StockTolerance | null = null): StockVariance {
  if (typeof counted !== 'number' || !Number.isFinite(counted)) return { status: 'pending', diff: null, percent: null }
  const diff = Math.round((counted - systemQty) * 1e6) / 1e6
  const percent = systemQty === 0 ? (diff === 0 ? 0 : Infinity) : (diff / Math.abs(systemQty)) * 100
  if (Math.abs(diff) < EPS) return { status: 'match', diff: 0, percent: 0 }
  const absOk = tolerance?.abs !== undefined && Math.abs(diff) <= tolerance.abs + EPS
  const pctOk = tolerance?.percent !== undefined && Math.abs(percent) <= tolerance.percent + EPS
  if (absOk || pctOk) return { status: 'within', diff, percent }
  return { status: diff > 0 ? 'over' : 'short', diff, percent }
}

export interface StockCountSummary extends Record<StockCountStatus, number> {
  total: number
  /** 已盤品項數 */
  counted: number
  /** 超出容差（盤盈 + 盤虧）的品項數 */
  exceptions: number
}

export function summarizeStockCount(items: readonly StockItem[], counts: StockCounts, tolerance: StockTolerance | null = null): StockCountSummary {
  const s: StockCountSummary = { total: items.length, counted: 0, exceptions: 0, pending: 0, match: 0, within: 0, over: 0, short: 0 }
  for (const item of items) {
    const v = stockVariance(item.systemQty, counts[item.code], tolerance)
    s[v.status]++
    if (v.status !== 'pending') s.counted++
  }
  s.exceptions = s.over + s.short
  return s
}

const norm = (code: string): string => String(code ?? '').trim().toUpperCase()

/** 依料號或其他條碼找品項（不分大小寫、去掉前後空白） */
export function findStockItem(items: readonly StockItem[], code: string): StockItem | undefined {
  const c = norm(code)
  if (!c) return undefined
  return items.find((i) => norm(i.code) === c) ?? items.find((i) => i.barcodes?.some((b) => norm(b) === c))
}
