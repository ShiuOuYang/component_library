/**
 * rmaReceive - 客退品收貨（ChptRmaReceive 使用，也可在後端做同樣的檢查）
 *
 * 依 RMA 單收客戶退回的產品：有序號的逐台比對，沒有序號的依料號點數量；
 * 依出貨日判斷是否在保固內；RMA 單上沒有的（客戶寄錯）另外記錄為非預期品。
 * 日期一律是 YYYY-MM-DD。
 */

export interface RmaLine {
  /** 序號；沒有時依料號點數量 */
  serial?: string
  part: string
  /** 數量（沒有序號時才用，預設 1） */
  qty?: number
  /** 出貨日（判斷保固） */
  shippedAt?: string
}

export interface RmaOrder {
  rma: string
  customer?: string
  lines: RmaLine[]
  /** 保固天數 */
  warrantyDays?: number
}

export type WarrantyStatus = 'in' | 'out' | 'unknown'

export interface RmaReceipt {
  id: string
  /** 掃到的條碼 */
  code: string
  serial?: string
  part: string
  /** 收貨時間（epoch 毫秒） */
  at: number
  /** 故障現象代碼 */
  symptom?: string
  warranty: WarrantyStatus
  /** RMA 單上沒有 */
  unexpected?: boolean
  by?: string
}

export type RmaRejectKind = 'duplicate' | 'over' | 'notOnRma'

export interface RmaMatch {
  line: RmaLine
  index: number
  /** 依序號或依料號對到 */
  by: 'serial' | 'part'
}

export interface RmaProgress {
  /** 預期件數 */
  expected: number
  /** 已收（RMA 單上的） */
  received: number
  unexpected: number
  /** 每一行已收幾件 */
  lines: { line: RmaLine; received: number; done: boolean }[]
  complete: boolean
}

const norm = (s: string | undefined): string => (s ?? '').trim().toUpperCase()
const DAY = 86_400_000

function dayNumber(date: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  if (!m) return null
  return Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!) / DAY
}

const lineQty = (l: RmaLine): number => (l.serial ? 1 : Math.max(1, l.qty ?? 1))

/** 每一行已收幾件 */
function receivedPerLine(order: RmaOrder, receipts: readonly RmaReceipt[]): number[] {
  const counts = order.lines.map(() => 0)
  for (const r of receipts) {
    if (r.unexpected) continue
    const i = r.serial ? order.lines.findIndex((l) => l.serial && norm(l.serial) === norm(r.serial)) : -1
    if (i >= 0) {
      counts[i]! += 1
      continue
    }
    const j = order.lines.findIndex((l, k) => !l.serial && norm(l.part) === norm(r.part) && counts[k]! < lineQty(l))
    if (j >= 0) counts[j]! += 1
  }
  return counts
}

/** 條碼對到 RMA 單的哪一行：先比序號，再比沒有序號的料號行 */
export function matchRmaLine(order: RmaOrder, code: string): RmaMatch | null {
  const key = norm(code)
  const s = order.lines.findIndex((l) => l.serial && norm(l.serial) === key)
  if (s >= 0) return { line: order.lines[s]!, index: s, by: 'serial' }
  const p = order.lines.findIndex((l) => !l.serial && norm(l.part) === key)
  if (p >= 0) return { line: order.lines[p]!, index: p, by: 'part' }
  return null
}

/** 保固狀態：出貨日 + 保固天數（含當天）之前為保固內 */
export function warrantyStatus(shippedAt: string | undefined, today: string, warrantyDays: number): WarrantyStatus {
  if (!shippedAt) return 'unknown'
  const a = dayNumber(shippedAt)
  const b = dayNumber(today)
  if (a === null || b === null) return 'unknown'
  return b - a <= warrantyDays ? 'in' : 'out'
}

/** 收貨前的檢查；非預期品回傳 'notOnRma'（由呼叫端決定要不要收） */
export function checkRmaReceive(order: RmaOrder, receipts: readonly RmaReceipt[], code: string): RmaRejectKind | null {
  const key = norm(code)
  if (receipts.some((r) => (r.serial ? norm(r.serial) === key : false))) return 'duplicate'
  const m = matchRmaLine(order, code)
  if (!m) return 'notOnRma'
  if (m.by === 'part') {
    const counts = receivedPerLine(order, receipts)
    const left = order.lines.some((l, i) => !l.serial && norm(l.part) === key && counts[i]! < lineQty(l))
    if (!left) return 'over'
  }
  return null
}

/** 收貨進度 */
export function rmaProgress(order: RmaOrder, receipts: readonly RmaReceipt[]): RmaProgress {
  const counts = receivedPerLine(order, receipts)
  const lines = order.lines.map((line, i) => ({ line, received: counts[i]!, done: counts[i]! >= lineQty(line) }))
  const expected = order.lines.reduce((n, l) => n + lineQty(l), 0)
  const received = counts.reduce((n, c) => n + c, 0)
  return {
    expected,
    received,
    unexpected: receipts.filter((r) => r.unexpected).length,
    lines,
    complete: expected > 0 && lines.every((l) => l.done),
  }
}
