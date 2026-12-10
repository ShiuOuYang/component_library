/**
 * fifo — 先進先出 / 先到期先出檢查
 *
 * 發料、上料、出貨時掃描批號，檢查是不是該先用的那一批：
 * - fifo：依入庫（或生產）日期，早的先用
 * - fefo：依有效期限，先到期的先用（沒有期限的排最後，再依日期）
 * - toleranceDays：和最早那批相差幾天內都算同一梯（例如同一週入庫的可以混用）
 * - 數量為 0、品質凍結（hold）的批不算在可用清單；過期的不能用
 */
import { toTime } from './time'

export interface FifoLot {
  lotId: string
  /** 入庫或生產日期 */
  date: number | string | Date
  /** 有效期限 */
  expiry?: number | string | Date | null
  /** 剩餘數量 */
  qty: number
  location?: string
  unit?: string
  /** 品質凍結，不能用 */
  hold?: boolean
}

export type FifoRule = 'fifo' | 'fefo'

export type FifoStatus = 'ok' | 'skip' | 'expired' | 'hold' | 'empty' | 'unknown'

export interface FifoResult {
  status: FifoStatus
  /** 掃到的批 */
  lot: FifoLot | null
  /** 應該先用的批（status 為 skip 時） */
  older: FifoLot[]
  /** 目前建議用的批（可用清單第一個） */
  next: FifoLot | null
}

const DAY = 86_400_000
const norm = (s: string): string => String(s ?? '').trim().toUpperCase()

/** 這一批過期了沒 */
export function isLotExpired(lot: FifoLot, now = Date.now()): boolean {
  const e = toTime(lot.expiry ?? null)
  return e !== null && e < now
}

/** 這一批可不可以用（有數量、沒凍結、沒過期） */
export function isLotAvailable(lot: FifoLot, now = Date.now()): boolean {
  return lot.qty > 0 && !lot.hold && !isLotExpired(lot, now)
}

/** 排序用的時間：fifo 看日期；fefo 看期限（沒有期限排最後） */
function keyOf(lot: FifoLot, rule: FifoRule): number {
  if (rule === 'fefo') return toTime(lot.expiry ?? null) ?? Number.POSITIVE_INFINITY
  return toTime(lot.date) ?? Number.POSITIVE_INFINITY
}

/** 可用的批，依規則排好（該先用的在前） */
export function fifoQueue(lots: readonly FifoLot[], rule: FifoRule = 'fifo', now = Date.now()): FifoLot[] {
  return lots
    .filter((l) => isLotAvailable(l, now))
    .map((lot, i) => ({ lot, i, k: keyOf(lot, rule), d: toTime(lot.date) ?? Number.POSITIVE_INFINITY }))
    .sort((a, b) => a.k - b.k || a.d - b.d || a.i - b.i)
    .map((x) => x.lot)
}

/** 掃到 lotId 時檢查 */
export function checkFifo(
  lots: readonly FifoLot[],
  lotId: string,
  options: { rule?: FifoRule; toleranceDays?: number; now?: number } = {},
): FifoResult {
  const rule = options.rule ?? 'fifo'
  const now = options.now ?? Date.now()
  const queue = fifoQueue(lots, rule, now)
  const next = queue[0] ?? null
  const id = norm(lotId)
  const lot = lots.find((l) => norm(l.lotId) === id) ?? null
  if (!lot) return { status: 'unknown', lot: null, older: [], next }
  if (lot.hold) return { status: 'hold', lot, older: [], next }
  if (isLotExpired(lot, now)) return { status: 'expired', lot, older: [], next }
  if (!(lot.qty > 0)) return { status: 'empty', lot, older: [], next }
  const mine = keyOf(lot, rule)
  const tolerance = Math.max(0, options.toleranceDays ?? 0) * DAY
  const older = queue.filter((l) => l !== lot && keyOf(l, rule) < mine - tolerance)
  return { status: older.length ? 'skip' : 'ok', lot, older, next }
}
