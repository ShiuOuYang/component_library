/**
 * 批次凍結（ChptLotHold）：品質異常時把批號凍結（hold），凍結中的批不能投料、出貨；
 * 解除（release）要有判定結果，通常要主管或品保授權。
 *
 * 紀錄只增不改：每次凍結、解除各一筆，目前狀態看這個批號最後一筆。
 * 所有函式都是純函式；isLotHeld 可以給其他站（投料、出貨）共用。
 */
import { sameSerial } from './reworkLimit'

export interface LotHoldEntry {
  lot: string
  action: 'hold' | 'release'
  /** 時間（epoch 毫秒） */
  at: number
  /** 凍結原因或解除的判定結果 */
  reason?: string
  note?: string
  /** 操作人 */
  by?: string
  /** 授權人（解除時） */
  approver?: string
}

export interface LotHoldState {
  lot: string
  held: boolean
  /** 凍結中：最後一次凍結的紀錄 */
  hold: LotHoldEntry | null
  /** 這個批號的所有紀錄（依時間） */
  entries: LotHoldEntry[]
}

export function lotHoldEntries(history: readonly LotHoldEntry[], lot: string): LotHoldEntry[] {
  return history
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => sameSerial(e.lot, lot))
    .sort((a, b) => a.e.at - b.e.at || a.i - b.i)
    .map(({ e }) => e)
}

export function lotHoldState(history: readonly LotHoldEntry[], lot: string): LotHoldState {
  const entries = lotHoldEntries(history, lot)
  const last = entries[entries.length - 1]
  const held = !!last && last.action === 'hold'
  return { lot: lot.trim(), held, hold: held ? last : null, entries }
}

export function isLotHeld(history: readonly LotHoldEntry[], lot: string): boolean {
  return lotHoldState(history, lot).held
}

/** 目前凍結中的批（依凍結時間，最新的在前） */
export function activeHolds(history: readonly LotHoldEntry[]): LotHoldEntry[] {
  const lastByLot = new Map<string, LotHoldEntry>()
  const sorted = history.map((e, i) => ({ e, i })).sort((a, b) => a.e.at - b.e.at || a.i - b.i)
  for (const { e } of sorted) lastByLot.set(e.lot.trim().toUpperCase(), e)
  return [...lastByLot.values()].filter((e) => e.action === 'hold').sort((a, b) => b.at - a.at)
}
