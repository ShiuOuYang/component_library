import type { ShiftDef } from './datePresets'

/**
 * 班別計算：現在是哪一班、這班幾點到幾點、已過 / 剩餘多久、生產日是哪一天、下一班是誰。
 *
 * - 班別依 start 排序；沒有 end 時延續到下一班開始（連續輪班），有 end 時下班到下一班之間是「非上班時間」
 * - 跨午夜（20:00–08:00）自動處理
 * - 生產日：夜班過了午夜仍算前一天的生產日。以 dayStart（預設最早的那一班開始時間）切日；
 *   dayNaming = 'end' 時以「這個生產日結束的那天」命名（例如 22:00 開始的大夜班算隔天）
 *
 * resolveShift(new Date(2026, 11, 8, 3, 0), [{ name: '早班', start: '08:00' }, { name: '夜班', start: '20:00' }])
 * // → 夜班，2026/12/7 20:00 – 12/8 08:00，生產日 '2026-12-07'
 */

/** 班別：在 ShiftDef（name、start）之外可指定下班時間與顏色 */
export interface ShiftSpec extends ShiftDef {
  /** 下班 'HH:mm'；不給時延續到下一班開始；早於 start 時視為隔天 */
  end?: string
  /** 顯示用的顏色（CSS 顏色字串） */
  color?: string
}

export interface ShiftOptions {
  /** 生產日從幾點開始 'HH:mm'，預設最早一班的開始時間 */
  dayStart?: string
  /** 生產日以開始那天（預設）或結束那天命名 */
  dayNaming?: 'start' | 'end'
}

export interface ShiftInfo<S extends ShiftSpec = ShiftSpec> {
  shift: S
  /** 第幾班（依開始時間排序後的索引） */
  index: number
  /** 開始（含） */
  start: Date
  /** 結束（不含） */
  end: Date
  /** 生產日 'YYYY-MM-DD' */
  productionDate: string
  /** 已過 ms */
  elapsed: number
  /** 剩餘 ms */
  remaining: number
  /** 0–1 */
  progress: number
}

export interface ShiftState<S extends ShiftSpec = ShiftSpec> {
  /** 目前的班；非上班時間為 null */
  current: ShiftInfo<S> | null
  /** 下一班（current 為 null 時就是即將開始的那一班） */
  next: { shift: S; start: Date; end: Date; productionDate: string }
  /** 上一班 */
  previous: { shift: S; start: Date; end: Date; productionDate: string }
  /** 距離下一班開始 ms */
  untilNext: number
}

const MINUTES_PER_DAY = 1440

/** 'HH:mm' → 分鐘 */
export function parseShiftTime(hm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hm.trim())
  if (!m) throw new Error(`Invalid shift time "${hm}" (expected HH:mm)`)
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 24 || min > 59 || (h === 24 && min > 0)) throw new Error(`Invalid shift time "${hm}"`)
  return h * 60 + min
}

const atMinute = (y: number, mo: number, d: number, minute: number): Date => new Date(y, mo, d, 0, minute)
const pad = (n: number): string => String(n).padStart(2, '0')
/** 'YYYY-MM-DD'（當地時間） */
export const toDateKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

interface Slot<S> {
  shift: S
  index: number
  start: Date
  end: Date
}

function sortShifts<S extends ShiftSpec>(shifts: readonly S[]): { shift: S; startMin: number; endMin: number | null }[] {
  if (!shifts.length) throw new Error('shifts is empty')
  return shifts
    .map((shift) => {
      const startMin = parseShiftTime(shift.start)
      let endMin: number | null = null
      if (shift.end) {
        endMin = parseShiftTime(shift.end)
        if (endMin <= startMin) endMin += MINUTES_PER_DAY
      }
      return { shift, startMin, endMin }
    })
    .sort((a, b) => a.startMin - b.startMin)
}

/** 某個生產日開始時刻對應的生產日字串 */
function productionDateOf(start: Date, dayStartMin: number, naming: 'start' | 'end'): string {
  let base = atMinute(start.getFullYear(), start.getMonth(), start.getDate(), dayStartMin)
  if (base > start) base = atMinute(start.getFullYear(), start.getMonth(), start.getDate() - 1, dayStartMin)
  if (naming === 'end' && dayStartMin > 0) base = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1)
  return toDateKey(base)
}

/** 把班別展開成前後幾天的時間段（依開始時間排序） */
function expand<S extends ShiftSpec>(now: Date, shifts: readonly S[]): Slot<S>[] {
  const sorted = sortShifts(shifts)
  const slots: Slot<S>[] = []
  for (let d = -2; d <= 2; d++) {
    sorted.forEach((s, index) => {
      const start = atMinute(now.getFullYear(), now.getMonth(), now.getDate() + d, s.startMin)
      slots.push({ shift: s.shift, index, start, end: start })
    })
  }
  // 結束：有 end 用 end（但不超過下一班開始），否則延續到下一班開始
  for (let i = 0; i < slots.length; i++) {
    const s = sorted[slots[i].index]
    const nextStart = slots[i + 1]?.start ?? new Date(slots[i].start.getTime() + MINUTES_PER_DAY * 60_000)
    if (s.endMin === null) {
      slots[i].end = nextStart
    } else {
      const st = slots[i].start
      const end = atMinute(st.getFullYear(), st.getMonth(), st.getDate(), s.endMin)
      slots[i].end = end < nextStart ? end : nextStart
    }
  }
  return slots
}

/** 現在的班別狀態 */
export function resolveShift<S extends ShiftSpec>(now: Date, shifts: readonly S[], options: ShiftOptions = {}): ShiftState<S> {
  const slots = expand(now, shifts)
  const dayStartMin = options.dayStart ? parseShiftTime(options.dayStart) % MINUTES_PER_DAY : sortShifts(shifts)[0].startMin
  const naming = options.dayNaming ?? 'start'
  const t = now.getTime()
  const pd = (slot: Slot<S>): string => productionDateOf(slot.start, dayStartMin, naming)
  const brief = (slot: Slot<S>) => ({ shift: slot.shift, start: slot.start, end: slot.end, productionDate: pd(slot) })

  // 最後一個「已經開始」的時段
  let i = -1
  for (let k = 0; k < slots.length; k++) if (slots[k].start.getTime() <= t) i = k
  const last = slots[i]
  const inside = t < last.end.getTime()
  const nextSlot = slots[i + 1]
  const prevSlot = inside ? slots[i - 1] : last

  let current: ShiftInfo<S> | null = null
  if (inside) {
    const total = last.end.getTime() - last.start.getTime()
    const elapsed = t - last.start.getTime()
    current = {
      shift: last.shift,
      index: last.index,
      start: last.start,
      end: last.end,
      productionDate: pd(last),
      elapsed,
      remaining: total - elapsed,
      progress: total > 0 ? Math.min(1, Math.max(0, elapsed / total)) : 0,
    }
  }
  return {
    current,
    next: brief(nextSlot),
    previous: brief(prevSlot),
    untilNext: nextSlot.start.getTime() - t,
  }
}

/** 某個時刻屬於哪個生產日（非上班時間算在下一班的生產日） */
export function productionDate(now: Date, shifts: readonly ShiftSpec[], options: ShiftOptions = {}): string {
  const s = resolveShift(now, shifts, options)
  return s.current?.productionDate ?? s.next.productionDate
}

/** ms → 'H:MM'（負數當 0） */
export function formatShiftDuration(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000))
  return `${Math.floor(totalMin / 60)}:${pad(totalMin % 60)}`
}

/** Date → 'HH:mm' */
export const formatClock = (d: Date, seconds = false): string =>
  `${pad(d.getHours())}:${pad(d.getMinutes())}${seconds ? `:${pad(d.getSeconds())}` : ''}`
