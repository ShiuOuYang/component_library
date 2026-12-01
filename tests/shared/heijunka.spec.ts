import { describe, expect, it } from 'vitest'
import { levelSequence, mixDeviation, moveCard, slotCounts, slotPlan } from '@/components/library/shared/heijunka'

describe('heijunka', () => {
  it('平準化順序：數量正確、品種分散', () => {
    const seq = levelSequence([
      { id: 'A', demand: 3 },
      { id: 'B', demand: 2 },
      { id: 'C', demand: 1 },
      { id: 'X', demand: 0 },
      { id: 'Y', demand: Number.NaN },
    ])
    expect(seq).toEqual(['A', 'B', 'A', 'C', 'B', 'A']) // 第 5 個位置 B 落後 0.67 > A 的 0.5
    expect(levelSequence([{ id: 'A', demand: 2.7 }])).toEqual(['A', 'A'])
    expect(levelSequence([])).toEqual([])
    // 需求相同：依原本順序交錯
    expect(levelSequence([{ id: 'P', demand: 2 }, { id: 'Q', demand: 2 }])).toEqual(['P', 'Q', 'P', 'Q'])
    // 差距相同時需求大的先
    expect(levelSequence([{ id: 'S', demand: 1 }, { id: 'L', demand: 3 }])[0]).toBe('L')
  })

  it('時段切分', () => {
    expect(slotPlan(['A', 'B', 'A', 'C', 'A', 'B', 'A'], 3)).toEqual([['A', 'B', 'A'], ['C', 'A'], ['B', 'A']])
    expect(slotPlan(['A'], 3)).toEqual([['A'], [], []])
    expect(slotPlan(['A', 'B'], 0)).toEqual([['A', 'B']])
  })

  it('偏差', () => {
    const products = [
      { id: 'A', demand: 2 },
      { id: 'B', demand: 2 },
    ]
    expect(mixDeviation(['A', 'B', 'A', 'B'], products).max).toBeCloseTo(0.5, 9)
    const batch = mixDeviation(['A', 'A', 'B', 'B'], products)
    expect(batch.max).toBeCloseTo(1, 9)
    expect(batch.byProduct.B).toBeCloseTo(1, 9)
    expect(mixDeviation(['A'], [{ id: 'A', demand: 0 }])).toEqual({ max: 0, byProduct: { A: 0 } })
  })

  it('移動卡片與各時段張數', () => {
    const plan = [['A', 'B', 'A'], ['C'], []]
    const moved = moveCard(plan, 'A', 0, 2)
    expect(moved).toEqual([['A', 'B'], ['C'], ['A']])
    expect(plan[0]).toHaveLength(3) // 不改原陣列
    expect(moveCard(plan, 'A', 0, 0)).toBe(plan)
    expect(moveCard(plan, 'B', 1, 0)).toBe(plan) // 該時段沒有這個產品
    expect(moveCard(plan, 'A', 0, 9)).toBe(plan)
    expect(slotCounts(moved, 'A')).toEqual([1, 0, 1])
  })
})
