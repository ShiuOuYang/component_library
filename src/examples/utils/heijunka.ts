/**
 * 平準化（Heijunka）：把一段期間內各產品的需求，排成數量與品種都平均分散的生產順序，再分配到平準化箱的時段（pitch）。
 *
 * - 順序（goal chasing）：第 k 個位置選「理想累計量 k × 需求 / 總數」與已排數量差距最大的產品；
 *   需求 A:B:C = 3:2:1 會排成 A B A C B A，而不是 AAABBC
 * - 偏差：每個位置上，各產品已排數量與理想累計量的差，越小越平準
 * - 時段：把順序依序切成 slots 段，每段的張數盡量相同（前面的時段多一張）
 */

export interface HeijunkaProduct {
  id: string
  name?: string
  /** 這段期間的需求（看板張數或件數） */
  demand: number
  /** 卡片顏色（沒給時依類別色） */
  color?: string
}

const demandOf = (p: HeijunkaProduct) => (Number.isFinite(p.demand) && p.demand > 0 ? Math.floor(p.demand) : 0)

/** 平準化順序（產品 id 的陣列） */
export function levelSequence(products: HeijunkaProduct[]): string[] {
  const items = products.map((p) => ({ id: p.id, d: demandOf(p), made: 0 })).filter((x) => x.d > 0)
  const total = items.reduce((s, x) => s + x.d, 0)
  const out: string[] = []
  for (let k = 1; k <= total; k++) {
    let best: (typeof items)[number] | null = null
    let bestGap = Number.NEGATIVE_INFINITY
    for (const x of items) {
      if (x.made >= x.d) continue
      const gap = (k * x.d) / total - x.made
      // 差距相同時需求大的先（避免小量產品擠在前面），再依原本順序
      if (gap > bestGap + 1e-9 || (Math.abs(gap - bestGap) <= 1e-9 && best && x.d > best.d)) {
        best = x
        bestGap = gap
      }
    }
    best!.made++
    out.push(best!.id)
  }
  return out
}

/** 把順序切成 slots 段（每段張數盡量相同，前面的多一張） */
export function slotPlan(sequence: string[], slots: number): string[][] {
  const n = Math.max(1, Math.floor(slots))
  const base = Math.floor(sequence.length / n)
  const extra = sequence.length % n
  const out: string[][] = []
  let i = 0
  for (let s = 0; s < n; s++) {
    const size = base + (s < extra ? 1 : 0)
    out.push(sequence.slice(i, i + size))
    i += size
  }
  return out
}

export interface MixDeviation {
  /** 所有位置、所有產品中最大的偏差（件） */
  max: number
  /** 各產品的最大偏差 */
  byProduct: Record<string, number>
}

/** 順序與理想比例的偏差（需求依 products；順序裡沒有的產品不算） */
export function mixDeviation(sequence: string[], products: HeijunkaProduct[]): MixDeviation {
  const demand = new Map(products.map((p) => [p.id, demandOf(p)]))
  const total = [...demand.values()].reduce((s, d) => s + d, 0)
  const made = new Map<string, number>()
  const byProduct: Record<string, number> = Object.fromEntries(products.map((p) => [p.id, 0]))
  if (!total) return { max: 0, byProduct }
  sequence.forEach((id, idx) => {
    made.set(id, (made.get(id) ?? 0) + 1)
    const k = idx + 1
    for (const p of products) {
      const ideal = (k * (demand.get(p.id) ?? 0)) / total
      const dev = Math.abs((made.get(p.id) ?? 0) - ideal)
      if (dev > byProduct[p.id]) byProduct[p.id] = dev
    }
  })
  return { max: Math.max(0, ...Object.values(byProduct)), byProduct }
}

/** 把某時段裡的一張某產品卡片移到另一個時段（放在最後面；不改原陣列） */
export function moveCard(plan: string[][], productId: string, from: number, to: number): string[][] {
  if (from === to || !plan[from] || !plan[to]) return plan
  const at = plan[from].lastIndexOf(productId)
  if (at < 0) return plan
  return plan.map((slot, i) => {
    if (i === from) return slot.filter((_, j) => j !== at)
    if (i === to) return [...slot, productId]
    return slot
  })
}

/** 各時段各產品的張數 */
export function slotCounts(plan: string[][], productId: string): number[] {
  return plan.map((slot) => slot.filter((id) => id === productId).length)
}
