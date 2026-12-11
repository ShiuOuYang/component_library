/**
 * kitCheck - 配件齊套確認（ChptKitCheck 使用，也可單獨用在後端檢查）
 *
 * 封箱前每一台都要放齊配件（說明書、線材、變壓器、保固卡…）：
 * 依機種的配件清單逐一掃描，數量都到了才算齊套；掃到清單外的、或超過數量都擋下。
 */
import { matchPartPattern } from './partReplace'

export interface KitItem {
  /** 料號（掃到的條碼和它相同就算這一項） */
  code: string
  /** 顯示名稱 */
  name?: string
  /** 數量，預設 1 */
  qty?: number
  /** 條碼規則（* 為萬用字元），例如 'ADP-65W-*' 有序號的配件 */
  pattern?: string
}

export interface KitScan {
  /** 掃到的條碼 */
  code: string
  /** 對應的配件料號 */
  item: string
  at: number
}

export interface KitUnit {
  id: string
  /** 主機序號；沒有要求時為 '' */
  serial: string
  /** 掃到的配件 */
  scans: KitScan[]
  /** 齊套時間 */
  at: number
  by?: string
}

export type KitRejectKind = 'unknown' | 'over' | 'duplicate'

export interface KitItemProgress {
  item: KitItem
  need: number
  got: number
  done: boolean
}

const norm = (s: string): string => s.trim().toUpperCase()

/** 掃到的條碼對應哪一項配件：先比料號，再比條碼規則；沒有為 null */
export function matchKitItem(items: readonly KitItem[], code: string): KitItem | null {
  const c = norm(code)
  return items.find((i) => norm(i.code) === c) ?? items.find((i) => i.pattern && matchPartPattern(code, i.pattern)) ?? null
}

/** 每一項的進度 */
export function kitProgress(items: readonly KitItem[], scans: readonly KitScan[]): KitItemProgress[] {
  return items.map((item) => {
    const need = Math.max(1, item.qty ?? 1)
    const got = scans.filter((s) => norm(s.item) === norm(item.code)).length
    return { item, need, got, done: got >= need }
  })
}

/** 全部齊套 */
export function kitComplete(items: readonly KitItem[], scans: readonly KitScan[]): boolean {
  return items.length > 0 && kitProgress(items, scans).every((p) => p.done)
}

/**
 * 掃一個配件前的檢查：
 * - unknown：不在配件清單
 * - over：這一項已經夠了
 * - duplicate：有條碼規則（有序號）的配件，同一個條碼掃第二次
 */
export function checkKitScan(items: readonly KitItem[], scans: readonly KitScan[], code: string): KitRejectKind | null {
  const item = matchKitItem(items, code)
  if (!item) return 'unknown'
  if (item.pattern && norm(item.code) !== norm(code) && scans.some((s) => norm(s.code) === norm(code))) return 'duplicate'
  const p = kitProgress([item], scans)[0]!
  if (p.done) return 'over'
  return null
}

/** 已包的台數與配件總數 */
export function summarizeKits(units: readonly KitUnit[], since = -Infinity): { units: number; scans: number } {
  const list = units.filter((u) => u.at >= since)
  return { units: list.length, scans: list.reduce((n, u) => n + u.scans.length, 0) }
}
