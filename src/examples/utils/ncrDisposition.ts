/**
 * 不合格品處置（NCR / MRB）的計算：數量分配檢查、損失金額、需要的簽核角色。
 *
 * 一張 NCR 有一個不良數，要分配到一或多種處置：
 * - rework 重工：另外花加工成本（每件），修好後回到良品
 * - scrap 報廢：損失整個單位成本
 * - uai 特採（use as is）：不花錢，但要說明理由，通常要客戶同意
 * - rtv 退供應商（return to vendor）：可以向供應商求償，要指定供應商
 * - sort 全檢挑選：花挑選成本（每件）；挑出來的不良之後還要再開處置，這裡只算挑選這一步
 * 分配合計必須剛好等於不良數，不能多也不能少。
 */

export type DispositionType = 'rework' | 'scrap' | 'uai' | 'rtv' | 'sort'

export const DISPOSITION_TYPES: DispositionType[] = ['rework', 'scrap', 'uai', 'rtv', 'sort']

export interface DispositionLine {
  id: string
  type: DispositionType
  qty: number
  /** 每件的處理成本（重工、挑選用；其他處置忽略） */
  costPerUnit?: number
  /** 退供應商的供應商 */
  supplier?: string
  /** 說明；特採必填 */
  note?: string
}

export interface NcrInfo {
  no: string
  part: string
  lot?: string
  /** 不良數 */
  ngQty: number
  /** 單位成本（報廢損失、向供應商求償都用這個） */
  unitCost: number
  /** 預設的供應商（退供應商沒有填時用） */
  supplier?: string
  description?: string
}

export type DispositionIssueCode = 'under' | 'over' | 'badQty' | 'needNote' | 'needSupplier' | 'empty'

export interface DispositionIssue {
  code: DispositionIssueCode
  /** 哪一行（整張單的問題沒有） */
  lineId?: string
  /** under / over 的數量 */
  qty?: number
}

export interface DispositionCheck {
  allocated: number
  /** 不良數 − 已分配（負數代表分配太多） */
  remaining: number
  issues: DispositionIssue[]
  ok: boolean
}

const qtyOf = (l: DispositionLine) => (Number.isFinite(l.qty) && l.qty > 0 ? l.qty : 0)

export function validateDisposition(ncr: NcrInfo, lines: DispositionLine[]): DispositionCheck {
  const issues: DispositionIssue[] = []
  if (!lines.length) issues.push({ code: 'empty' })
  for (const l of lines) {
    if (!Number.isInteger(l.qty) || l.qty <= 0) issues.push({ code: 'badQty', lineId: l.id })
    if (l.type === 'uai' && !l.note?.trim()) issues.push({ code: 'needNote', lineId: l.id })
    if (l.type === 'rtv' && !(l.supplier?.trim() || ncr.supplier?.trim())) issues.push({ code: 'needSupplier', lineId: l.id })
  }
  const allocated = lines.reduce((s, l) => s + qtyOf(l), 0)
  const remaining = ncr.ngQty - allocated
  if (lines.length && remaining > 0) issues.push({ code: 'under', qty: remaining })
  if (remaining < 0) issues.push({ code: 'over', qty: -remaining })
  return { allocated, remaining, issues, ok: issues.length === 0 }
}

export interface DispositionCost {
  /** 各處置的花費（報廢 = 單位成本，重工 / 挑選 = 每件處理成本） */
  byType: Record<DispositionType, number>
  /** 總損失 */
  total: number
  /** 可以向供應商求償的金額（退供應商數量 × 單位成本） */
  recoverable: number
  /** 各處置的數量 */
  qtyByType: Record<DispositionType, number>
}

const zero = (): Record<DispositionType, number> => ({ rework: 0, scrap: 0, uai: 0, rtv: 0, sort: 0 })

export function dispositionCost(ncr: NcrInfo, lines: DispositionLine[]): DispositionCost {
  const byType = zero()
  const qtyByType = zero()
  let recoverable = 0
  const unit = Number.isFinite(ncr.unitCost) && ncr.unitCost > 0 ? ncr.unitCost : 0
  for (const l of lines) {
    const q = qtyOf(l)
    qtyByType[l.type] += q
    const per = Number.isFinite(l.costPerUnit) && (l.costPerUnit as number) > 0 ? (l.costPerUnit as number) : 0
    if (l.type === 'scrap') byType.scrap += q * unit
    else if (l.type === 'rework' || l.type === 'sort') byType[l.type] += q * per
    else if (l.type === 'rtv') recoverable += q * unit
  }
  const total = DISPOSITION_TYPES.reduce((s, k) => s + byType[k], 0)
  return { byType, total, recoverable, qtyByType }
}

/** 角色代碼（顯示名稱由語系或 roleLabels 提供） */
export type ApproverRole = string

export interface DispositionRules {
  /** 各處置需要的簽核角色 */
  approvers: Partial<Record<DispositionType, ApproverRole[]>>
  /** 損失金額達到門檻時另外需要的角色（例如超過 5 萬要廠長） */
  costApprovals: { threshold: number; roles: ApproverRole[] }[]
}

export const DEFAULT_DISPOSITION_RULES: DispositionRules = {
  approvers: {
    rework: ['production', 'qa'],
    scrap: ['qa'],
    uai: ['qa', 'customer'],
    rtv: ['qa', 'purchasing'],
    sort: ['qa'],
  },
  costApprovals: [{ threshold: 50000, roles: ['plantManager'] }],
}

export interface RequiredApprover {
  role: ApproverRole
  /** 為什麼需要：哪些處置，或達到的金額門檻 */
  types: DispositionType[]
  threshold?: number
}

/** 依處置方式與損失金額組出需要的簽核角色（依第一次需要的順序，不重複） */
export function requiredApprovers(lines: DispositionLine[], cost: number, rules: DispositionRules = DEFAULT_DISPOSITION_RULES): RequiredApprover[] {
  const out = new Map<ApproverRole, RequiredApprover>()
  const used = DISPOSITION_TYPES.filter((t) => lines.some((l) => l.type === t && qtyOf(l) > 0))
  for (const t of used) {
    for (const role of rules.approvers[t] ?? []) {
      const r = out.get(role) ?? { role, types: [] }
      r.types.push(t)
      out.set(role, r)
    }
  }
  for (const c of [...rules.costApprovals].sort((a, b) => a.threshold - b.threshold)) {
    if (cost < c.threshold) continue
    for (const role of c.roles) {
      const r = out.get(role) ?? { role, types: [] }
      r.threshold = c.threshold
      out.set(role, r)
    }
  }
  return [...out.values()]
}
