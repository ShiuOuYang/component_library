/**
 * 停機原因登錄（ChptDowntimeLogger）的資料模型與統計。
 *
 * 原因是一棵樹（大類 → 細項，可以再往下），每次停機是一筆事件：開始、結束（還在停機時為 null）、原因、備註。
 * 統計時只算落在指定時段（例如本班）內的部分：跨班的停機會被切開，各班只算自己的那段。
 * 原因可以對應 OEE 的六大損失（oeeLoss），直接換算成 OeeChart 要的損失時間。
 */
import { toTime } from '@/components/library/shared/time'

export type DowntimeOeeLoss = 'breakdown' | 'setup' | 'minorStops' | 'reducedSpeed' | 'startupRejects' | 'productionRejects'

export interface DowntimeReason {
  id: string
  label: string
  /** Material Symbols 圖示名稱 */
  icon?: string
  /** 對應的 OEE 損失；子項沒有設定時沿用上層 */
  oeeLoss?: DowntimeOeeLoss
  children?: DowntimeReason[]
}

export interface DowntimeEvent {
  id: string
  start: number | string | Date
  /** 還在停機時為 null */
  end?: number | string | Date | null
  /** 原因（葉節點 id）；還沒選為 null */
  reasonId?: string | null
  note?: string
}

export interface FlatReason {
  reason: DowntimeReason
  /** 從大類到自己的 id */
  path: string[]
  /** 從大類到自己的名稱 */
  labels: string[]
  depth: number
  leaf: boolean
  oeeLoss?: DowntimeOeeLoss
}

/** 展開原因樹（深度優先），帶上路徑與繼承的 OEE 損失 */
export function flattenReasons(reasons: DowntimeReason[]): FlatReason[] {
  const out: FlatReason[] = []
  const walk = (list: DowntimeReason[], path: string[], labels: string[], loss?: DowntimeOeeLoss) => {
    for (const r of list) {
      const p = [...path, r.id]
      const l = [...labels, r.label]
      const oeeLoss = r.oeeLoss ?? loss
      out.push({ reason: r, path: p, labels: l, depth: p.length - 1, leaf: !r.children?.length, oeeLoss })
      if (r.children?.length) walk(r.children, p, l, oeeLoss)
    }
  }
  walk(reasons, [], [])
  return out
}

/** 依 id 找原因（含路徑）；找不到為 null */
export function findReason(reasons: DowntimeReason[], id: string | null | undefined): FlatReason | null {
  if (!id) return null
  return flattenReasons(reasons).find((f) => f.reason.id === id) ?? null
}

const t = (v: DowntimeEvent['start'] | null | undefined): number | null => toTime(v ?? null)

/** 事件的時間長度（毫秒）；還在停機時算到 now；在 [from, to] 之外的部分不算 */
export function eventDuration(e: DowntimeEvent, now: number, from = -Infinity, to = Infinity): number {
  const s = t(e.start)
  if (s === null) return 0
  const end = t(e.end) ?? now
  const a = Math.max(s, from)
  const b = Math.min(end, to)
  return Math.max(0, b - a)
}

export const isOpen = (e: DowntimeEvent) => e.end === null || e.end === undefined

export interface DowntimeReasonTotal {
  id: string
  labels: string[]
  total: number
  count: number
}

export interface DowntimeSummary {
  /** 總停機時間（毫秒） */
  total: number
  count: number
  /** 還沒選原因的事件數 */
  unassigned: number
  /** 進行中的事件 */
  open: DowntimeEvent | null
  /** 依原因（葉節點）合計，時間由多到少；沒選原因的歸在 id 為空字串的那一列 */
  byReason: DowntimeReasonTotal[]
  /** 依大類合計 */
  byCategory: DowntimeReasonTotal[]
  /** 最長的一次 */
  longest: DowntimeEvent | null
}

export interface DowntimeWindow {
  from?: number | string | Date | null
  to?: number | string | Date | null
  now?: number | string | Date
}

/** 落在時段內的事件（依開始時間排序，新的在前） */
export function eventsInWindow(events: DowntimeEvent[], window: DowntimeWindow = {}): DowntimeEvent[] {
  const now = t(window.now ?? Date.now()) ?? Date.now()
  const from = t(window.from ?? null) ?? -Infinity
  const to = t(window.to ?? null) ?? Infinity
  return events
    .filter((e) => {
      const s = t(e.start)
      if (s === null) return false
      const end = t(e.end) ?? now
      return end > from && s < to
    })
    .sort((a, b) => (t(b.start) ?? 0) - (t(a.start) ?? 0))
}

export function summarizeDowntime(events: DowntimeEvent[], reasons: DowntimeReason[], window: DowntimeWindow = {}): DowntimeSummary {
  const now = t(window.now ?? Date.now()) ?? Date.now()
  const from = t(window.from ?? null) ?? -Infinity
  const to = t(window.to ?? null) ?? Infinity
  const flat = flattenReasons(reasons)
  const byId = new Map(flat.map((f) => [f.reason.id, f]))
  const reasonMap = new Map<string, DowntimeReasonTotal>()
  const catMap = new Map<string, DowntimeReasonTotal>()
  const inWin = eventsInWindow(events, window)
  let total = 0
  let unassigned = 0
  let longest: DowntimeEvent | null = null
  let longestDur = -1
  for (const e of inWin) {
    const d = eventDuration(e, now, from, to)
    total += d
    if (d > longestDur) {
      longestDur = d
      longest = e
    }
    const f = e.reasonId ? byId.get(e.reasonId) : undefined
    if (!f) unassigned++
    const key = f ? f.reason.id : ''
    const row = reasonMap.get(key) ?? { id: key, labels: f ? f.labels : [], total: 0, count: 0 }
    row.total += d
    row.count++
    reasonMap.set(key, row)
    const catKey = f ? f.path[0] : ''
    const cat = catMap.get(catKey) ?? { id: catKey, labels: f ? [f.labels[0]] : [], total: 0, count: 0 }
    cat.total += d
    cat.count++
    catMap.set(catKey, cat)
  }
  const sort = (m: Map<string, DowntimeReasonTotal>) => [...m.values()].sort((a, b) => b.total - a.total)
  return {
    total,
    count: inWin.length,
    unassigned,
    open: events.find(isOpen) ?? null,
    byReason: sort(reasonMap),
    byCategory: sort(catMap),
    longest,
  }
}

/** 換算成 OEE 六大損失（分鐘）；沒有對應或沒選原因的停機算在 fallback（預設設備故障） */
export function downtimeToOeeLosses(
  events: DowntimeEvent[],
  reasons: DowntimeReason[],
  window: DowntimeWindow = {},
  fallback: DowntimeOeeLoss = 'breakdown',
): Partial<Record<DowntimeOeeLoss, number>> {
  const now = t(window.now ?? Date.now()) ?? Date.now()
  const from = t(window.from ?? null) ?? -Infinity
  const to = t(window.to ?? null) ?? Infinity
  const byId = new Map(flattenReasons(reasons).map((f) => [f.reason.id, f]))
  const out: Partial<Record<DowntimeOeeLoss, number>> = {}
  for (const e of eventsInWindow(events, window)) {
    const loss = (e.reasonId ? byId.get(e.reasonId)?.oeeLoss : undefined) ?? fallback
    out[loss] = (out[loss] ?? 0) + eventDuration(e, now, from, to) / 60_000
  }
  return out
}

/** 檢查一筆事件：結束要在開始之後；與其他事件重疊時回傳重疊的那一筆 */
export function validateEvent(e: DowntimeEvent, others: DowntimeEvent[], now: number = Date.now()): { ok: boolean; reason?: 'order' | 'overlap' | 'future'; with?: DowntimeEvent } {
  const s = t(e.start)
  const end = t(e.end) ?? now
  // 開始在未來時先報「未來」：比「結束要晚於開始」更直接（使用者改的通常是開始時間）
  if (s !== null && s > now) return { ok: false, reason: 'future' }
  if (s === null || end <= s) return { ok: false, reason: 'order' }
  for (const o of others) {
    if (o.id === e.id) continue
    const os = t(o.start)
    if (os === null) continue
    const oe = t(o.end) ?? now
    if (s < oe && os < end) return { ok: false, reason: 'overlap', with: o }
  }
  return { ok: true }
}

let seq = 0
export function downtimeId(): string {
  seq += 1
  return `dt${Date.now().toString(36)}${seq.toString(36)}`
}

/** 毫秒 → H:MM:SS（不到一小時為 M:SS） */
export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`
}
