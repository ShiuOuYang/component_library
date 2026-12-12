/**
 * scrapLog - 報廢登錄（ChptScrapLog 使用，也可在後端做同樣的計算）
 *
 * 現場報廢：掃料號、填數量與原因，依單位成本算出報廢金額；
 * 金額達門檻要主管核准。統計依原因排序（柏拉圖），找出最該改善的原因。
 */

export interface ScrapPart {
  /** 料號 */
  id: string
  name: string
  /** 單位成本 */
  unitCost: number
  /** 單位，例如 pcs、kg */
  unit?: string
}

export interface ScrapReason {
  code: string
  label: string
}

export interface ScrapEntry {
  /** 報廢單號 */
  id: string
  at: number
  part: string
  qty: number
  reason: string
  cost: number
  station?: string
  remark?: string
  by?: string
  /** 核准人（金額達門檻時） */
  approvedBy?: string
}

export interface ScrapDraft {
  part: string
  qty: number | null
  reason: string
}

export interface ScrapReasonTotal {
  reason: string
  qty: number
  cost: number
  /** 佔總金額百分比 */
  pct: number
  /** 累計百分比 */
  cumPct: number
}

export interface ScrapTotals {
  count: number
  qty: number
  cost: number
  /** 依金額由大到小 */
  byReason: ScrapReasonTotal[]
}

export type ScrapRejectKind = 'unknownPart' | 'noQty' | 'noReason' | 'needApproval' | 'notApprover'

const norm = (s: string): string => s.trim().toUpperCase()
const r2 = (n: number): number => Math.round(n * 100) / 100
const pad = (n: number) => String(n).padStart(2, '0')

/** 依料號找料（不分大小寫） */
export function findScrapPart(parts: readonly ScrapPart[], code: string): ScrapPart | null {
  const key = norm(code)
  return parts.find((p) => norm(p.id) === key) ?? null
}

/** 報廢金額 */
export function scrapCost(part: ScrapPart, qty: number): number {
  return r2(part.unitCost * qty)
}

/** 金額達門檻要核准（門檻 0 或沒給表示不用） */
export function needsScrapApproval(cost: number, threshold = 0): boolean {
  return threshold > 0 && cost >= threshold
}

/** 登錄前的檢查；approver 在金額達門檻時必填，approvers 有給時要在名單內 */
export function checkScrapEntry(
  parts: readonly ScrapPart[],
  reasons: readonly ScrapReason[],
  draft: ScrapDraft,
  opts: { threshold?: number; approver?: string; approvers?: readonly string[] } = {},
): ScrapRejectKind | null {
  const part = findScrapPart(parts, draft.part)
  if (!part) return 'unknownPart'
  if (draft.qty === null || !Number.isFinite(draft.qty) || draft.qty <= 0) return 'noQty'
  if (!reasons.some((r) => r.code === draft.reason)) return 'noReason'
  if (needsScrapApproval(scrapCost(part, draft.qty), opts.threshold)) {
    const who = norm(opts.approver ?? '')
    if (!who) return 'needApproval'
    if (opts.approvers?.length && !opts.approvers.some((a) => norm(a) === who)) return 'notApprover'
  }
  return null
}

/** 合計與依原因的柏拉圖 */
export function scrapTotals(entries: readonly ScrapEntry[]): ScrapTotals {
  const map = new Map<string, { qty: number; cost: number }>()
  let qty = 0
  let cost = 0
  for (const e of entries) {
    qty += e.qty
    cost += e.cost
    const m = map.get(e.reason) ?? { qty: 0, cost: 0 }
    m.qty += e.qty
    m.cost += e.cost
    map.set(e.reason, m)
  }
  let cum = 0
  const byReason = [...map.entries()]
    .sort((a, b) => b[1].cost - a[1].cost || b[1].qty - a[1].qty)
    .map(([reason, m]) => {
      const pct = cost > 0 ? Math.round((m.cost / cost) * 1000) / 10 : 0
      cum = cost > 0 ? cum + m.cost : 0
      return { reason, qty: r2(m.qty), cost: r2(m.cost), pct, cumPct: cost > 0 ? Math.round((cum / cost) * 1000) / 10 : 0 }
    })
  return { count: entries.length, qty: r2(qty), cost: r2(cost), byReason }
}

/** 下一個報廢單號：SC-YYMMDD-NNN */
export function nextScrapId(entries: readonly ScrapEntry[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `SC-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  const max = entries.reduce((n, e) => (e.id.startsWith(prefix) ? Math.max(n, Number(e.id.slice(prefix.length)) || 0) : n), 0)
  return `${prefix}${String(max + 1).padStart(3, '0')}`
}

/** 金額加千分位 */
export function formatScrapMoney(n: number): string {
  const [int, dec] = r2(n).toFixed(2).split('.')
  const body = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return dec === '00' ? body : `${body}.${dec}`
}
