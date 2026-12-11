/**
 * 補印管控（ChptLabelReprint）：序號、箱號標籤補印要留紀錄、要有原因，
 * 免授權的次數用完要主管授權，到上限就不能再補印，避免同一個序號有好幾張標籤在外面流通。
 *
 * 第 1 張是原始標籤，第 n 次補印印出來的是第 n + 1 張（copy），標籤上可以印「補印 #2」。
 * 所有函式都是純函式。
 */
import { sameSerial } from './reworkLimit'

export interface ReprintReason {
  value: string
  label: string
  /** 要先把舊標籤掃回來（作廢）才能補印，例如破損、印錯 */
  returnLabel?: boolean
  /** 這個原因一律要主管授權，例如遺失 */
  authorize?: boolean
}

export interface ReprintEntry {
  serial: string
  /** 時間（epoch 毫秒） */
  at: number
  /** 原因（ReprintReason.value） */
  reason: string
  /** 印出來的是第幾張（原始標籤為 1） */
  copy: number
  operator?: string
  /** 授權主管 */
  approver?: string
  /** 舊標籤已掃回作廢 */
  returned?: boolean
}

/** free 免授權、authorize 需要主管授權、blocked 已達上限 */
export type ReprintState = 'free' | 'authorize' | 'blocked'

export interface ReprintRule {
  /** 免授權可以補印幾次，預設 1 */
  free?: number
  /** 最多補印幾次；0 不限，預設 3 */
  max?: number
}

export interface ReprintCheck {
  serial: string
  /** 已補印幾次 */
  count: number
  /** 下一張是第幾張 */
  copy: number
  state: ReprintState
  /** 還可以免授權補印幾次 */
  remainingFree: number
  /** 這個序號的補印紀錄（依時間） */
  entries: ReprintEntry[]
}

export function reprintEntries(history: readonly ReprintEntry[], serial: string): ReprintEntry[] {
  return history.filter((e) => sameSerial(e.serial, serial)).sort((a, b) => a.at - b.at)
}

/** 查這個序號還能不能補印 */
export function checkReprint(history: readonly ReprintEntry[], serial: string, rule: ReprintRule = {}): ReprintCheck {
  const free = Math.max(0, rule.free ?? 1)
  const max = Math.max(0, rule.max ?? 3)
  const entries = reprintEntries(history, serial)
  const count = entries.length
  const state: ReprintState = max > 0 && count >= max ? 'blocked' : count >= free ? 'authorize' : 'free'
  return { serial: serial.trim(), count, copy: count + 2, state, remainingFree: Math.max(0, free - count), entries }
}

/** 這次補印要不要主管授權：免授權次數用完，或原因本身要授權 */
export function reprintNeedsAuthorization(check: ReprintCheck, reason?: ReprintReason | null): boolean {
  return check.state === 'authorize' || !!reason?.authorize
}

export function normalizeReprintReasons(reasons: ReadonlyArray<string | ReprintReason>): ReprintReason[] {
  return reasons.map((r) => (typeof r === 'string' ? { value: r, label: r } : r))
}

/** 依原因統計補印次數（看哪種原因最多） */
export function reprintByReason(history: readonly ReprintEntry[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const e of history) out[e.reason] = (out[e.reason] ?? 0) + 1
  return out
}
