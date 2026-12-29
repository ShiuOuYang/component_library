/**
 * 揀料清單（ChptPickList）：依工單需求從儲位揀料，掃碼核對料號與數量。
 *
 * - 每一行是一個料號：需求數、已揀數、儲位、庫存（可選）、可用的替代料
 * - 掃碼格式：「料號」、「料號*數量」或「料號*數量*批號」（分隔符號可以是 * | 或逗號）；沒有數量時算 1
 * - 掃到替代料時先回報，由使用者確認後才寫入；超揀（超過需求）預設擋下
 * - 依儲位排序（自然排序：A-2 在 A-10 前面），揀料動線最短
 */
import { compareLoose } from '@/components/library/shared/intl'

export interface PickLine {
  id: string
  partNo: string
  description?: string
  /** 需求數 */
  required: number
  /** 已揀數 */
  picked?: number
  /** 儲位（例如 A-03-2） */
  location?: string
  unit?: string
  /** 可用庫存；給了才判斷缺料 */
  onHand?: number | null
  /** 可用的替代料號 */
  substitutes?: string[]
  /** 已揀的批號紀錄 */
  lots?: { lot: string; qty: number; partNo?: string }[]
}

export type PickLineStatus = 'done' | 'partial' | 'pending' | 'short'

export interface PickScan {
  partNo: string
  qty: number
  lot?: string
}

/** 解析掃碼內容；格式不對時回傳 null */
export function parsePickScan(raw: string): PickScan | null {
  const parts = raw
    .trim()
    .split(/[*|,]/)
    .map((p) => p.trim())
  if (!parts[0]) return null
  const qty = parts[1] === undefined || parts[1] === '' ? 1 : Number(parts[1])
  if (!Number.isFinite(qty) || qty <= 0) return null
  const scan: PickScan = { partNo: parts[0], qty }
  if (parts[2]) scan.lot = parts[2]
  return scan
}

const picked = (l: PickLine) => (typeof l.picked === 'number' && l.picked > 0 ? l.picked : 0)

/** 還要揀多少 */
export const remaining = (l: PickLine) => Math.max(0, l.required - picked(l))

export function pickLineStatus(l: PickLine): PickLineStatus {
  const p = picked(l)
  if (p >= l.required) return 'done'
  if (typeof l.onHand === 'number' && l.onHand < remaining(l)) return 'short'
  return p > 0 ? 'partial' : 'pending'
}

/** 儲位的自然排序（數字部分依數值比較）；沒有儲位的排最後 */
export function compareLocation(a?: string, b?: string): number {
  if (!a && !b) return 0
  if (!a) return 1
  if (!b) return -1
  return compareLoose(a, b)
}

export type PickScanResult =
  | { status: 'ok'; line: PickLine; lines: PickLine[]; scan: PickScan }
  | { status: 'substitute'; line: PickLine; scan: PickScan }
  | { status: 'over'; line: PickLine; scan: PickScan; remaining: number }
  | { status: 'done'; line: PickLine; scan: PickScan }
  | { status: 'unknown'; scan: PickScan }
  | { status: 'invalid' }

/**
 * 套用一次掃碼。substitute：掃到替代料，要確認後用 confirmSubstitute = true 再呼叫一次。
 * allowOver：允許超揀。
 */
export function applyPickScan(
  lines: PickLine[],
  raw: string,
  opts: { allowOver?: boolean; confirmSubstitute?: boolean } = {},
): PickScanResult {
  const scan = parsePickScan(raw)
  if (!scan) return { status: 'invalid' }
  const key = scan.partNo.toUpperCase()
  // 同一料號可能出現在多行（例如分批需求）：先找還沒揀完的
  const direct = lines.filter((l) => l.partNo.toUpperCase() === key)
  let line = direct.find((l) => remaining(l) > 0) ?? direct[0]
  let isSub = false
  if (!line) {
    const subs = lines.filter((l) => l.substitutes?.some((s) => s.toUpperCase() === key))
    line = subs.find((l) => remaining(l) > 0) ?? subs[0]
    isSub = !!line
  }
  if (!line) return { status: 'unknown', scan }
  if (remaining(line) === 0) return { status: 'done', line, scan }
  if (isSub && !opts.confirmSubstitute) return { status: 'substitute', line, scan }
  if (scan.qty > remaining(line) && !opts.allowOver) return { status: 'over', line, scan, remaining: remaining(line) }
  const target = line
  const updated: PickLine = {
    ...target,
    picked: picked(target) + scan.qty,
    lots: [...(target.lots ?? []), { lot: scan.lot ?? '', qty: scan.qty, ...(isSub ? { partNo: scan.partNo } : {}) }],
  }
  return { status: 'ok', line: updated, lines: lines.map((l) => (l.id === target.id ? updated : l)), scan }
}

export interface PickSummary {
  total: number
  done: number
  short: number
  requiredQty: number
  pickedQty: number
  /** 0 ~ 1（以數量計，超揀不算） */
  progress: number
  complete: boolean
}

export function summarizePick(lines: PickLine[]): PickSummary {
  const requiredQty = lines.reduce((s, l) => s + Math.max(0, l.required), 0)
  const pickedQty = lines.reduce((s, l) => s + Math.min(picked(l), Math.max(0, l.required)), 0)
  const done = lines.filter((l) => pickLineStatus(l) === 'done').length
  return {
    total: lines.length,
    done,
    short: lines.filter((l) => pickLineStatus(l) === 'short').length,
    requiredQty,
    pickedQty,
    progress: requiredQty ? pickedQty / requiredQty : 0,
    complete: lines.length > 0 && done === lines.length,
  }
}
