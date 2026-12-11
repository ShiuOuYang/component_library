/**
 * lotMerge - 併批（ChptLotMerge 使用，也可在後端做同樣的檢查）
 *
 * 把同料號的幾個零星批合成一批（例如尾數合箱、散料合盤）：
 * 料號要相同、不能有凍結批、日期碼不能差太多、總量不能超過容器上限。
 * 合併後的日期與有效期限取最早的（保守，先進先出與過期管控才不會出錯），並保留來源批追溯。
 */

export interface MergeLot {
  /** 批號 */
  lot: string
  /** 料號 */
  part: string
  qty: number
  /** 生產日期 / 日期碼（YYYY-MM-DD） */
  date?: string
  /** 有效期限（YYYY-MM-DD） */
  expiry?: string
  /** 凍結中 */
  held?: boolean
}

export interface LotMergeRules {
  /** 指定料號；沒給時以第一批為準 */
  part?: string
  /** 日期最多相差幾天 */
  maxSpanDays?: number | null
  /** 合併後總量上限 */
  maxQty?: number | null
  /** 最多幾批 */
  maxLots?: number | null
}

export type LotMergeRejectKind = 'duplicate' | 'held' | 'part' | 'span' | 'qty' | 'count'

export interface MergedLot {
  lot: string
  part: string
  qty: number
  /** 最早的日期 */
  date?: string
  /** 最早的有效期限 */
  expiry?: string
  /** 來源批 */
  sources: { lot: string; qty: number }[]
}

const norm = (s: string): string => s.trim().toUpperCase()
const DAY = 86_400_000

function dayNumber(date: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  if (!m) return null
  return Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!) / DAY
}

/** 日期最早到最晚差幾天；少於兩個有效日期為 0 */
export function dateSpanDays(dates: readonly (string | undefined)[]): number {
  const days = dates.map((d) => (d ? dayNumber(d) : null)).filter((d): d is number => d !== null)
  if (days.length < 2) return 0
  return Math.max(...days) - Math.min(...days)
}

const earliest = (values: (string | undefined)[]): string | undefined =>
  values.filter((v): v is string => !!v && dayNumber(v) !== null).sort()[0]

/** 加入一批前的檢查 */
export function checkMergeLot(selected: readonly MergeLot[], lot: MergeLot, rules: LotMergeRules = {}): LotMergeRejectKind | null {
  if (selected.some((l) => norm(l.lot) === norm(lot.lot))) return 'duplicate'
  if (lot.held) return 'held'
  const part = rules.part ?? selected[0]?.part
  if (part && norm(part) !== norm(lot.part)) return 'part'
  if (rules.maxLots && selected.length >= rules.maxLots) return 'count'
  if (rules.maxSpanDays !== null && rules.maxSpanDays !== undefined && dateSpanDays([...selected.map((l) => l.date), lot.date]) > rules.maxSpanDays) return 'span'
  if (rules.maxQty !== null && rules.maxQty !== undefined && totalQty(selected) + lot.qty > rules.maxQty + 1e-9) return 'qty'
  return null
}

/** 總量 */
export function totalQty(lots: readonly MergeLot[]): number {
  return Math.round(lots.reduce((n, l) => n + l.qty, 0) * 1e6) / 1e6
}

/** 合併結果（不檢查規則；先用 checkMergeLot 逐批加入） */
export function mergeLots(lots: readonly MergeLot[], id: string): MergedLot {
  const date = earliest(lots.map((l) => l.date))
  const expiry = earliest(lots.map((l) => l.expiry))
  return {
    lot: id,
    part: lots[0]?.part ?? '',
    qty: totalQty(lots),
    ...(date ? { date } : {}),
    ...(expiry ? { expiry } : {}),
    sources: lots.map((l) => ({ lot: l.lot, qty: l.qty })),
  }
}
