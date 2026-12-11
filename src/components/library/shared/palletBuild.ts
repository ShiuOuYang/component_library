/**
 * palletBuild - 棧板堆疊（ChptPalletBuild 使用，也可在後端做同樣的檢查）
 *
 * 把封好的箱子一箱一箱掃上棧板：每層幾箱、疊幾層；
 * 同一板通常要同訂單、同目的地，有時不能混料號，總重不能超過棧板或貨車限制。
 */

export interface PalletCarton {
  /** 箱號 */
  carton: string
  /** 訂單 */
  order?: string
  /** 目的地 / 客戶 */
  dest?: string
  /** 料號 */
  part?: string
  /** 箱內數量 */
  qty?: number
  /** 箱重（kg） */
  weight?: number
}

export interface PalletRules {
  /** 每層幾箱 */
  perLayer: number
  /** 疊幾層 */
  layers: number
  /** 同一板要同訂單 */
  sameOrder?: boolean
  /** 同一板要同目的地 */
  sameDest?: boolean
  /** 可以混料號 */
  mixedParts?: boolean
  /** 總重上限（含棧板重） */
  maxWeight?: number | null
  /** 棧板本身重量 */
  tare?: number
}

export type PalletRejectKind = 'duplicate' | 'full' | 'order' | 'dest' | 'part' | 'weight'

export interface PalletSummary {
  count: number
  capacity: number
  /** 目前在第幾層（1 起算；滿板時為最上層） */
  layer: number
  /** 目前這層已放幾箱 */
  inLayer: number
  full: boolean
  /** 總重（含棧板） */
  weight: number
  qty: number
  /** 各料號箱數與數量 */
  parts: { part: string; cartons: number; qty: number }[]
}

const norm = (s: string | undefined): string => (s ?? '').trim().toUpperCase()
const round = (n: number): number => Math.round(n * 1000) / 1000

/** 一板可放幾箱 */
export function palletCapacity(rules: Pick<PalletRules, 'perLayer' | 'layers'>): number {
  return Math.max(0, Math.floor(rules.perLayer)) * Math.max(0, Math.floor(rules.layers))
}

/** 依放上去的順序分層（第一層在最前） */
export function palletLayers<T>(cartons: readonly T[], perLayer: number): T[][] {
  const size = Math.max(1, Math.floor(perLayer))
  const out: T[][] = []
  for (let i = 0; i < cartons.length; i += size) out.push(cartons.slice(i, i + size))
  return out
}

/** 總重（含棧板） */
export function palletWeight(cartons: readonly PalletCarton[], tare = 0): number {
  return round(cartons.reduce((n, c) => n + (c.weight ?? 0), tare))
}

/** 放上一箱前的檢查；以第一箱的訂單、目的地、料號為準 */
export function checkPalletCarton(cartons: readonly PalletCarton[], c: PalletCarton, rules: PalletRules): PalletRejectKind | null {
  if (cartons.some((x) => norm(x.carton) === norm(c.carton))) return 'duplicate'
  if (cartons.length >= palletCapacity(rules)) return 'full'
  const first = cartons[0]
  if (first) {
    if (rules.sameOrder && norm(first.order) !== norm(c.order)) return 'order'
    if (rules.sameDest && norm(first.dest) !== norm(c.dest)) return 'dest'
    if (rules.mixedParts === false && norm(first.part) !== norm(c.part)) return 'part'
  }
  if (rules.maxWeight !== null && rules.maxWeight !== undefined && palletWeight(cartons, rules.tare ?? 0) + (c.weight ?? 0) > rules.maxWeight + 1e-9) return 'weight'
  return null
}

/** 統計 */
export function palletSummary(cartons: readonly PalletCarton[], rules: PalletRules): PalletSummary {
  const capacity = palletCapacity(rules)
  const per = Math.max(1, Math.floor(rules.perLayer))
  const count = cartons.length
  const full = capacity > 0 && count >= capacity
  const layer = count === 0 ? 1 : full ? Math.ceil(count / per) : Math.floor(count / per) + 1
  const inLayer = full ? count - (layer - 1) * per : count % per
  const parts = new Map<string, { part: string; cartons: number; qty: number }>()
  for (const c of cartons) {
    const key = c.part ?? ''
    const p = parts.get(key) ?? { part: key, cartons: 0, qty: 0 }
    p.cartons += 1
    p.qty = round(p.qty + (c.qty ?? 0))
    parts.set(key, p)
  }
  return {
    count,
    capacity,
    layer,
    inLayer,
    full,
    weight: palletWeight(cartons, rules.tare ?? 0),
    qty: round(cartons.reduce((n, c) => n + (c.qty ?? 0), 0)),
    parts: [...parts.values()],
  }
}
