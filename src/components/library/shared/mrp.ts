/**
 * 物料需求計畫（MRP）單一料號的時間分期展開。
 *
 * 每一期：
 *   可用量 = 上期預計在庫 + 本期預計到貨
 *   淨需求 = max(0, 毛需求 + 安全庫存 − 可用量)
 *   有淨需求時依批量規則開計畫訂單，在本期收料；下單期 = 收料期 − 前置時間
 *   預計在庫 = 可用量 + 計畫收料 − 毛需求
 * 下單期落在第一期之前代表已經來不及照正常前置時間下單（要催料或趕工），列為「逾期下單」。
 *
 * 批量規則：
 *   - lfl 逐批（lot for lot）：缺多少開多少
 *   - fixed 固定批量：開批量的整數倍
 *   - min 最小批量：至少 min，超過時進位到 multiple 的倍數
 *   - poq 期間訂購量（periodic order quantity）：一次開足未來 periods 期的需求
 */

export type LotRule = { kind: 'lfl' } | { kind: 'fixed'; qty: number } | { kind: 'min'; min: number; multiple?: number } | { kind: 'poq'; periods: number }

export interface MrpInput {
  periods: string[]
  /** 毛需求（依 periods 順序） */
  gross: number[]
  /** 預計到貨（已下單的採購 / 工單） */
  scheduled?: number[]
  /** 期初在庫 */
  onHand: number
  safetyStock?: number
  /** 前置時間（期） */
  leadTime: number
  lotRule?: LotRule
}

export interface MrpPeriod {
  period: string
  gross: number
  scheduled: number
  /** 期末預計在庫 */
  projected: number
  net: number
  plannedReceipt: number
  plannedRelease: number
}

export interface MrpAction {
  /** 下單期（可能是負數：在第一期之前） */
  releaseIndex: number
  receiptIndex: number
  qty: number
  /** 下單期已經過了 */
  pastDue: boolean
}

export interface MrpResult {
  rows: MrpPeriod[]
  actions: MrpAction[]
  /** 逾期下單的總量 */
  pastDueQty: number
}

const val = (arr: number[] | undefined, i: number) => {
  const v = arr?.[i]
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0
}

function lotSize(net: number, rule: LotRule, poqNeed: number): number {
  switch (rule.kind) {
    case 'fixed':
      return rule.qty > 0 ? Math.ceil(net / rule.qty) * rule.qty : net
    case 'min': {
      const q = Math.max(net, rule.min > 0 ? rule.min : 0)
      const m = rule.multiple && rule.multiple > 0 ? rule.multiple : 1
      return Math.ceil(q / m) * m
    }
    case 'poq':
      return Math.max(net, poqNeed)
    default:
      return net
  }
}

export function mrpExplode(input: MrpInput): MrpResult {
  const n = input.periods.length
  const rule = input.lotRule ?? { kind: 'lfl' }
  const safety = Math.max(0, input.safetyStock ?? 0)
  const lt = Math.max(0, Math.floor(input.leadTime || 0))
  const rows: MrpPeriod[] = input.periods.map((period, i) => ({
    period,
    gross: val(input.gross, i),
    scheduled: val(input.scheduled, i),
    projected: 0,
    net: 0,
    plannedReceipt: 0,
    plannedRelease: 0,
  }))
  const actions: MrpAction[] = []
  let prev = Math.max(0, input.onHand || 0)
  for (let i = 0; i < n; i++) {
    const r = rows[i]
    const avail = prev + r.scheduled
    r.net = Math.max(0, r.gross + safety - avail)
    if (r.net > 0) {
      let poqNeed = 0
      if (rule.kind === 'poq') {
        const span = Math.max(1, Math.floor(rule.periods))
        const end = Math.min(n, i + span)
        let need = safety - avail
        for (let k = i; k < end; k++) need += rows[k].gross - (k > i ? rows[k].scheduled : 0)
        poqNeed = Math.max(0, need)
      }
      const qty = lotSize(r.net, rule, poqNeed)
      r.plannedReceipt = qty
      const rel = i - lt
      if (rel >= 0) rows[rel].plannedRelease += qty
      actions.push({ releaseIndex: rel, receiptIndex: i, qty, pastDue: rel < 0 })
    }
    r.projected = avail + r.plannedReceipt - r.gross
    prev = r.projected
  }
  return {
    rows,
    actions,
    pastDueQty: actions.filter((a) => a.pastDue).reduce((s, a) => s + a.qty, 0),
  }
}
