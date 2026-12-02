/**
 * 交接班紀錄（ChptShiftHandover）的資料模型。
 *
 * - 班次（HandoverShift）依時間排列，最後一班是目前這一班；交班人寫說明，接班人簽收
 * - 交接事項（HandoverItem）在某一班建立，還沒結案時會一直「帶入」之後的每一班，直到某一班結案
 * - 每個班次看到：上一班帶入的未結事項、本班新增、本班結案
 */

export type HandoverCategory = 'equipment' | 'quality' | 'material' | 'safety' | 'other'
export type HandoverPriority = 'high' | 'normal'

export interface HandoverItem {
  id: string
  category: HandoverCategory
  title: string
  detail?: string
  priority?: HandoverPriority
  /** 建立的班次 id */
  shiftId: string
  createdBy?: string
  /** 結案的班次 id；未結為 null / undefined */
  closedShiftId?: string | null
  closedBy?: string
  /** 結案說明 */
  resolution?: string
}

export interface HandoverShift {
  id: string
  /** 例如「11/30 早班」 */
  label: string
  /** 交班人 */
  outgoing?: string
  /** 接班人（簽收後才有） */
  ackBy?: string | null
  /** 簽收時間 */
  ackAt?: number | string | null
  /** 交班說明 */
  note?: string
}

export const HANDOVER_CATEGORIES: HandoverCategory[] = ['safety', 'quality', 'equipment', 'material', 'other']

export interface HandoverView {
  shift: HandoverShift
  index: number
  /** 之前的班次建立、到這一班開始時還沒結案的事項（含在本班結案的） */
  carried: HandoverItem[]
  /** 本班新增 */
  added: HandoverItem[]
  /** 本班結案（不論哪一班建立） */
  closed: HandoverItem[]
  /** 交給下一班的未結事項數 */
  openAtEnd: number
  /** 未結的高優先事項（交給下一班時要特別提醒） */
  openHigh: HandoverItem[]
}

/** 事項在第幾個班次建立 / 結案（找不到班次時為 −1） */
function shiftIndex(shifts: HandoverShift[], id: string | null | undefined): number {
  return id ? shifts.findIndex((s) => s.id === id) : -1
}

/** 某一班開始時是否還開著：在之前的班建立，且沒有在之前的班結案 */
function openAtStart(item: HandoverItem, shifts: HandoverShift[], i: number): boolean {
  const created = shiftIndex(shifts, item.shiftId)
  if (created < 0 || created >= i) return false
  const closed = shiftIndex(shifts, item.closedShiftId)
  return closed < 0 || closed >= i
}

/** 某一班結束時是否還開著 */
function openAtEnd(item: HandoverItem, shifts: HandoverShift[], i: number): boolean {
  const created = shiftIndex(shifts, item.shiftId)
  if (created < 0 || created > i) return false
  const closed = shiftIndex(shifts, item.closedShiftId)
  return closed < 0 || closed > i
}

const PRIORITY_ORDER = (i: HandoverItem) => (i.priority === 'high' ? 0 : 1)
const CATEGORY_ORDER = (i: HandoverItem) => HANDOVER_CATEGORIES.indexOf(i.category)
const sortItems = (list: HandoverItem[]) => [...list].sort((a, b) => PRIORITY_ORDER(a) - PRIORITY_ORDER(b) || CATEGORY_ORDER(a) - CATEGORY_ORDER(b))

export function handoverView(items: HandoverItem[], shifts: HandoverShift[], shiftId: string): HandoverView | null {
  const index = shiftIndex(shifts, shiftId)
  if (index < 0) return null
  const ends = items.filter((it) => openAtEnd(it, shifts, index))
  return {
    shift: shifts[index],
    index,
    carried: sortItems(items.filter((it) => openAtStart(it, shifts, index))),
    added: sortItems(items.filter((it) => it.shiftId === shiftId)),
    closed: sortItems(items.filter((it) => it.closedShiftId === shiftId)),
    openAtEnd: ends.length,
    openHigh: sortItems(ends.filter((it) => it.priority === 'high')),
  }
}

/** 事項已經跨了幾個班次（到 asOf 那一班為止；建立當班為 0） */
export function handoverAge(item: HandoverItem, shifts: HandoverShift[], asOfShiftId: string): number {
  const created = shiftIndex(shifts, item.shiftId)
  const asOf = shiftIndex(shifts, asOfShiftId)
  if (created < 0 || asOf < 0) return 0
  const closed = shiftIndex(shifts, item.closedShiftId)
  const end = closed >= 0 ? Math.min(closed, asOf) : asOf
  return Math.max(0, end - created)
}

/** 各分類的未結數（到某一班結束時） */
export function openByCategory(items: HandoverItem[], shifts: HandoverShift[], shiftId: string): Record<HandoverCategory, number> {
  const index = shiftIndex(shifts, shiftId)
  const out = Object.fromEntries(HANDOVER_CATEGORIES.map((c) => [c, 0])) as Record<HandoverCategory, number>
  if (index < 0) return out
  for (const it of items) if (openAtEnd(it, shifts, index)) out[it.category] = (out[it.category] ?? 0) + 1
  return out
}

let seq = 0
export function handoverId(): string {
  seq += 1
  return `ho${Date.now().toString(36)}${seq.toString(36)}`
}
