/**
 * 急救箱品項管理：每項有應備數量與效期，依現有數量與到期日判定
 * 缺少、即將到期、已過期；補充或盤點後留下紀錄。
 */

export interface FirstAidItem {
  id: string
  name: string
  /** 應備數量 */
  required: number
  /** 目前數量 */
  qty: number
  /** 單位 */
  unit?: string
  /** 效期（時間戳）；無效期的耗材不填 */
  expires?: number
  /** 新品保存天數；有值時可一鍵換新並重算效期 */
  shelfDays?: number
}

export type FirstAidState = 'ok' | 'low' | 'soon' | 'expired'

export interface FirstAidKit {
  id: string
  location: string
  items: FirstAidItem[]
  /** 最近一次檢查時間 */
  checkedAt?: number
  checkedBy?: string
}

export interface FirstAidLog {
  id: string
  kit: string
  at: number
  /** 品項 id → 補充數量（負數為取用） */
  changes: Record<string, number>
  /** 更換效期的品項 */
  renewed?: string[]
  by?: string
  note?: string
}

const DAY = 86_400_000

/** 單一品項狀態；過期優先，其次缺少，再其次即將到期 */
export function firstAidState(item: FirstAidItem, now = Date.now(), soonDays = 30): FirstAidState {
  if (item.expires !== undefined && item.expires <= now) return 'expired'
  if (item.qty < item.required) return 'low'
  if (item.expires !== undefined && item.expires - now <= soonDays * DAY) return 'soon'
  return 'ok'
}

export interface FirstAidSummary {
  ok: number
  low: number
  soon: number
  expired: number
  /** 最早到期日 */
  nextExpiry: number | null
  /** 需補充（缺少或過期）的品項與數量 */
  shopping: { item: FirstAidItem; qty: number }[]
}

export function firstAidSummary(kit: FirstAidKit, now = Date.now(), soonDays = 30): FirstAidSummary {
  const out: FirstAidSummary = { ok: 0, low: 0, soon: 0, expired: 0, nextExpiry: null, shopping: [] }
  for (const it of kit.items) {
    const st = firstAidState(it, now, soonDays)
    out[st]++
    if (it.expires !== undefined && it.expires > now) out.nextExpiry = out.nextExpiry === null ? it.expires : Math.min(out.nextExpiry, it.expires)
    const need = st === 'expired' ? it.required : Math.max(0, it.required - it.qty)
    if (need > 0) out.shopping.push({ item: it, qty: need })
  }
  return out
}

/** 剩餘天數（無條件進位）；無效期為 null */
export function firstAidDaysLeft(item: FirstAidItem, now = Date.now()): number | null {
  return item.expires === undefined ? null : Math.ceil((item.expires - now) / DAY)
}

export function nextFirstAidLogId(logs: readonly FirstAidLog[], at = Date.now()): string {
  const d = new Date(at)
  const pad = (n: number) => String(n).padStart(2, '0')
  const prefix = `FA-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const l of logs) if (l.id.startsWith(prefix)) n = Math.max(n, Number(l.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}

export type FirstAidRejectKind = 'badQty' | 'unknownItem' | 'noShelfLife'
