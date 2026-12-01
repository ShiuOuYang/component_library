/**
 * SMED（快速換線）時間分析：把換線作業分成內部作業（要停機才能做）與外部作業（機台還在生產時就能做），
 * 計算停機時間，並模擬把內部作業轉成外部、多人並行之後的改善效果。
 *
 * - 內部作業在停機期間依人員（lane）各自依序進行；多人並行時，停機時間 = 最忙那個人的內部作業總和
 * - 外部作業在停機前（準備，phase = 'before'）或停機後（收尾，phase = 'after'）進行，不計入停機
 * - 時間軸以停機開始為 0：停機前的外部作業是負的時間
 */

export type SmedType = 'internal' | 'external'

export interface SmedElement {
  id: string
  name: string
  /** 時間（分鐘或任何一致的單位） */
  duration: number
  type: SmedType
  /** 外部作業在停機前或停機後（預設停機前） */
  phase?: 'before' | 'after'
  /** 由第幾位人員執行（0 起算，預設 0） */
  crew?: number
  /** 不能轉成外部作業（例如拆模本身） */
  fixed?: boolean
}

export interface SmedItem {
  element: SmedElement
  lane: number
  start: number
  end: number
  /** 外部作業的時段：停機前 / 停機後；內部作業為 during */
  phase: 'before' | 'during' | 'after'
}

export interface SmedLayout {
  items: SmedItem[]
  lanes: number
  /** 停機時間 */
  downtime: number
  /** 停機前準備時間（最長的人） */
  pre: number
  /** 停機後收尾時間（最長的人） */
  post: number
  /** 所有作業時間總和（人時） */
  totalWork: number
  internalWork: number
  externalWork: number
}

const dur = (e: SmedElement) => (Number.isFinite(e.duration) && e.duration > 0 ? e.duration : 0)
const laneOf = (e: SmedElement) => (Number.isInteger(e.crew) && (e.crew as number) >= 0 ? (e.crew as number) : 0)

export function smedLayout(elements: SmedElement[]): SmedLayout {
  const lanes = Math.max(1, ...elements.map((e) => laneOf(e) + 1))
  const items: SmedItem[] = []
  const internalSum = new Array(lanes).fill(0)
  const preSum = new Array(lanes).fill(0)
  const postSum = new Array(lanes).fill(0)
  for (const e of elements) {
    const l = laneOf(e)
    if (e.type === 'internal') internalSum[l] += dur(e)
    else if (e.phase === 'after') postSum[l] += dur(e)
    else preSum[l] += dur(e)
  }
  const downtime = Math.max(0, ...internalSum)
  // 依原本順序排：停機前的作業結束在 0，停機中從 0 開始，停機後從停機結束開始
  const preCursor = preSum.map((s) => -s)
  const inCursor = new Array(lanes).fill(0)
  const postCursor = new Array(lanes).fill(downtime)
  for (const e of elements) {
    const l = laneOf(e)
    const d = dur(e)
    if (e.type === 'internal') {
      items.push({ element: e, lane: l, start: inCursor[l], end: inCursor[l] + d, phase: 'during' })
      inCursor[l] += d
    } else if (e.phase === 'after') {
      items.push({ element: e, lane: l, start: postCursor[l], end: postCursor[l] + d, phase: 'after' })
      postCursor[l] += d
    } else {
      items.push({ element: e, lane: l, start: preCursor[l], end: preCursor[l] + d, phase: 'before' })
      preCursor[l] += d
    }
  }
  const internalWork = internalSum.reduce((s, v) => s + v, 0)
  const externalWork = elements.filter((e) => e.type === 'external').reduce((s, e) => s + dur(e), 0)
  return {
    items,
    lanes,
    downtime,
    pre: Math.max(0, ...preSum),
    post: Math.max(0, ...postSum),
    totalWork: internalWork + externalWork,
    internalWork,
    externalWork,
  }
}

/** 把一項作業在內部 / 外部之間切換（固定的作業不變；不改原陣列） */
export function toggleSmedType(elements: SmedElement[], id: string): SmedElement[] {
  return elements.map((e) => (e.id === id && !e.fixed ? { ...e, type: e.type === 'internal' ? 'external' : 'internal' } : e))
}

/** 停機時間縮短的比例（0–1）；改善前停機為 0 時為 null */
export function smedReduction(before: SmedLayout, after: SmedLayout): number | null {
  return before.downtime > 0 ? (before.downtime - after.downtime) / before.downtime : null
}
