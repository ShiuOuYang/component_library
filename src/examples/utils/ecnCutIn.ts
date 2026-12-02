/**
 * 工程變更（ECN）的新舊料切換點：舊料怎麼處置、什麼時候開始用新料、會損失多少。
 *
 * - 每一處舊料（在庫、在製、在途）選處置：用完（useUp）、報廢（scrap）、重工成新料（rework）、退回供應商（return）
 * - 「用完」的舊料依各期需求依序消耗，舊料不夠的那一期開始用新料 —— 那一期就是切換點
 * - 有強制切換期（客戶要求、法規生效）時，從那一期起一律用新料，還沒用完的舊料轉成報廢
 * - 損失：報廢 = 數量 × 單位成本；重工 = 數量 × 每件重工成本；退回 = 數量 × 單位成本 × (1 − 退回可收回比例)
 */

export type OldStockAction = 'useUp' | 'scrap' | 'rework' | 'return'

export const OLD_STOCK_ACTIONS: OldStockAction[] = ['useUp', 'scrap', 'rework', 'return']

export interface StockBucket {
  id: string
  /** 庫位 / 製程 */
  location: string
  qty: number
  /** 在庫、在製、在途 */
  kind?: 'stock' | 'wip' | 'transit'
  action: OldStockAction
}

export interface CutInInput {
  periods: string[]
  /** 各期需求（用量） */
  demand: number[]
  buckets: StockBucket[]
  /** 舊料單位成本 */
  unitCost: number
  /** 每件重工成本 */
  reworkCost?: number
  /** 退回時可收回的比例（0–1） */
  returnCredit?: number
  /** 強制切換期（從這一期起只能用新料）；不在 periods 裡時視為沒有 */
  mandatory?: string | null
}

export interface CutInPeriod {
  period: string
  demand: number
  /** 這期用掉的舊料 */
  oldUsed: number
  /** 這期需要的新料 */
  newUsed: number
  /** 期末剩下的「用完」舊料 */
  oldLeft: number
}

export interface CutInResult {
  rows: CutInPeriod[]
  /** 選「用完」的舊料總數 */
  useUpQty: number
  /** 第一期需要新料的位置；整段期間舊料都夠用時為 null */
  cutInIndex: number | null
  /** 用不完、轉報廢的舊料（強制切換或期間結束時還剩下） */
  leftover: number
  /** 期間結束還剩下、但沒有強制切換：之後還會繼續用，不算損失 */
  carryOver: number
  cost: { scrap: number; rework: number; return: number; total: number }
  /** 依處置的數量 */
  qtyByAction: Record<OldStockAction, number>
}

const pos = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

export function cutInPlan(input: CutInInput): CutInResult {
  const qtyByAction: Record<OldStockAction, number> = { useUp: 0, scrap: 0, rework: 0, return: 0 }
  for (const b of input.buckets) qtyByAction[b.action] += pos(b.qty)
  const mandatoryIdx = input.mandatory ? input.periods.indexOf(input.mandatory) : -1
  let left = qtyByAction.useUp
  let cutInIndex: number | null = null
  let leftover = 0
  const rows: CutInPeriod[] = input.periods.map((period, i) => {
    const demand = pos(input.demand[i])
    if (mandatoryIdx >= 0 && i === mandatoryIdx) {
      leftover = left
      left = 0
    }
    const oldUsed = Math.min(left, demand)
    left -= oldUsed
    const newUsed = demand - oldUsed
    if (newUsed > 0 && cutInIndex === null) cutInIndex = i
    return { period, demand, oldUsed, newUsed, oldLeft: left }
  })
  // 沒有強制切換：期間結束還剩的舊料之後繼續用
  const carryOver = mandatoryIdx >= 0 ? 0 : left
  if (mandatoryIdx >= 0 && cutInIndex === null) cutInIndex = mandatoryIdx
  const unit = pos(input.unitCost)
  const scrap = (qtyByAction.scrap + leftover) * unit
  const rework = qtyByAction.rework * pos(input.reworkCost)
  const credit = Math.min(1, Math.max(0, input.returnCredit ?? 0))
  const ret = qtyByAction.return * unit * (1 - credit)
  return {
    rows,
    useUpQty: qtyByAction.useUp,
    cutInIndex,
    leftover,
    carryOver,
    cost: { scrap, rework, return: ret, total: scrap + rework + ret },
    qtyByAction,
  }
}
