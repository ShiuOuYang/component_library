/**
 * 刀具 / 模具壽命：已用次數對比壽命上限、狀態、剩餘可用時間、換刀紀錄與實際壽命統計。
 *
 * - 狀態：used ÷ life 未達警戒比例是正常，達到警戒比例是警戒，達到壽命是超過壽命
 * - 剩餘時間：剩餘次數 ÷ 每小時用量（沒有用量速率時無法估算）
 * - 換刀：把目前的用量寫進紀錄、用量歸零；紀錄可以看出實際壽命（例如常常提早換刀代表崩刃或設定太保守）
 */

export interface ToolChange {
  /** 換刀時間（ISO 字串） */
  at: string
  /** 換下來時的用量 */
  used: number
  /** 原因代碼或文字 */
  reason?: string
  by?: string
}

export interface ToolItem {
  id: string
  name: string
  /** 工站 / 機台 */
  station?: string
  /** 已用次數（沖次、加工數、模次…） */
  used: number
  /** 壽命上限 */
  life: number
  /** 警戒比例（0–1）；沒給時用元件的預設值 */
  warnAt?: number
  /** 每小時用量，用來估算剩餘時間 */
  ratePerHour?: number
  history?: ToolChange[]
}

export type ToolStatus = 'ok' | 'warn' | 'expired'

export const DEFAULT_WARN_AT = 0.85

const finite = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)

/** 用量比例（life ≤ 0 時視為已超過） */
export function lifeRatio(tool: ToolItem): number {
  const life = finite(tool.life)
  if (life <= 0) return 1
  return Math.max(0, finite(tool.used)) / life
}

export function toolStatus(tool: ToolItem, warnAt = DEFAULT_WARN_AT): ToolStatus {
  const r = lifeRatio(tool)
  if (r >= 1) return 'expired'
  const w = tool.warnAt ?? warnAt
  return r >= w ? 'warn' : 'ok'
}

export function remainingUses(tool: ToolItem): number {
  return Math.max(0, finite(tool.life) - Math.max(0, finite(tool.used)))
}

/** 剩餘可用小時；沒有用量速率時為 null */
export function remainingHours(tool: ToolItem): number | null {
  const rate = finite(tool.ratePerHour)
  if (rate <= 0) return null
  return remainingUses(tool) / rate
}

export interface LifeStats {
  /** 換刀次數 */
  changes: number
  /** 平均實際壽命（換下來時的用量） */
  avgActual: number | null
  /** 平均實際壽命 ÷ 壽命上限 */
  avgRatio: number | null
  /** 提早換刀（未達警戒比例就換）的次數 */
  early: number
}

export function lifeStats(tool: ToolItem, warnAt = DEFAULT_WARN_AT): LifeStats {
  const h = (tool.history ?? []).filter((c) => Number.isFinite(c.used) && c.used >= 0)
  if (!h.length) return { changes: 0, avgActual: null, avgRatio: null, early: 0 }
  const avg = h.reduce((s, c) => s + c.used, 0) / h.length
  const life = finite(tool.life)
  const w = tool.warnAt ?? warnAt
  return {
    changes: h.length,
    avgActual: avg,
    avgRatio: life > 0 ? avg / life : null,
    early: life > 0 ? h.filter((c) => c.used < life * w).length : 0,
  }
}

/** 換刀：寫入紀錄（最新的在前面）並歸零（不改原物件） */
export function replaceTool(tool: ToolItem, change: Omit<ToolChange, 'used'>): ToolItem {
  return { ...tool, used: 0, history: [{ ...change, used: Math.max(0, finite(tool.used)) }, ...(tool.history ?? [])] }
}

export type ToolSort = 'remaining' | 'station' | 'name'

const collator = new Intl.Collator(undefined, { numeric: true })

/** 排序：剩餘比例少的在前（超過壽命最前）、依工站、依名稱 */
export function sortTools(tools: ToolItem[], by: ToolSort = 'remaining'): ToolItem[] {
  const arr = [...tools]
  if (by === 'remaining') return arr.sort((a, b) => lifeRatio(b) - lifeRatio(a) || collator.compare(a.name, b.name))
  if (by === 'station') return arr.sort((a, b) => collator.compare(a.station ?? '', b.station ?? '') || collator.compare(a.name, b.name))
  return arr.sort((a, b) => collator.compare(a.name, b.name))
}

export function toolSummary(tools: ToolItem[], warnAt = DEFAULT_WARN_AT): Record<ToolStatus, number> {
  const out: Record<ToolStatus, number> = { ok: 0, warn: 0, expired: 0 }
  for (const t of tools) out[toolStatus(t, warnAt)]++
  return out
}
