import { describe, expect, it } from 'vitest'
import { cutInPlan, type CutInInput } from '@/components/library/shared/ecnCutIn'

const BASE: CutInInput = {
  periods: ['P1', 'P2', 'P3', 'P4'],
  demand: [100, 100, 100, 100],
  buckets: [
    { id: 'a', location: '倉', qty: 150, action: 'useUp' },
    { id: 'b', location: '線邊', qty: 30, action: 'useUp', kind: 'wip' },
    { id: 'c', location: '在途', qty: 50, action: 'return' },
    { id: 'd', location: '不良', qty: 10, action: 'scrap' },
    { id: 'e', location: '重工', qty: 20, action: 'rework' },
  ],
  unitCost: 10,
  reworkCost: 2,
  returnCredit: 0.6,
}

describe('ecnCutIn', () => {
  it('用完再切：切換點、各期新舊料、損失', () => {
    const r = cutInPlan(BASE)
    expect(r.useUpQty).toBe(180)
    expect(r.rows.map((x) => [x.oldUsed, x.newUsed, x.oldLeft])).toEqual([
      [100, 0, 80],
      [80, 20, 0],
      [0, 100, 0],
      [0, 100, 0],
    ])
    expect(r.cutInIndex).toBe(1)
    expect(r.leftover).toBe(0)
    expect(r.carryOver).toBe(0)
    expect(r.cost.scrap).toBe(100)
    expect(r.cost.rework).toBe(40)
    expect(r.cost.return).toBeCloseTo(200, 9) // 50 × 10 × 0.4
    expect(r.cost.total).toBeCloseTo(340, 9)
    expect(r.qtyByAction).toEqual({ useUp: 180, scrap: 10, rework: 20, return: 50 })
  })

  it('強制切換：剩下的轉報廢', () => {
    const r = cutInPlan({ ...BASE, buckets: [{ id: 'a', location: '倉', qty: 350, action: 'useUp' }], mandatory: 'P3' })
    expect(r.rows.map((x) => x.oldUsed)).toEqual([100, 100, 0, 0])
    expect(r.leftover).toBe(150)
    expect(r.cutInIndex).toBe(2)
    expect(r.cost.scrap).toBe(1500)
    // 強制切換前就用完：切換點在用完那期
    expect(cutInPlan({ ...BASE, mandatory: 'P4' }).cutInIndex).toBe(1)
    // 強制切換期需求為 0、舊料又夠用：切換點就是強制切換期
    const z = cutInPlan({ ...BASE, demand: [10, 0, 0, 0], buckets: [{ id: 'a', location: '倉', qty: 100, action: 'useUp' }], mandatory: 'P3' })
    expect(z.cutInIndex).toBe(2)
    expect(z.leftover).toBe(90)
  })

  it('期間內都夠用、無效輸入、退回比例夾在 0–1', () => {
    const r = cutInPlan({ ...BASE, buckets: [{ id: 'a', location: '倉', qty: 1000, action: 'useUp' }], mandatory: 'nope' })
    expect(r.cutInIndex).toBeNull()
    expect(r.carryOver).toBe(600)
    expect(r.leftover).toBe(0)
    const bad = cutInPlan({ periods: ['P1'], demand: [Number.NaN], buckets: [{ id: 'x', location: '?', qty: -5, action: 'return' }], unitCost: -1, returnCredit: 5 })
    expect(bad.rows[0]).toMatchObject({ demand: 0, oldUsed: 0, newUsed: 0 })
    expect(bad.cost.total).toBe(0)
    expect(cutInPlan({ ...BASE, returnCredit: -1, reworkCost: undefined }).cost).toMatchObject({ return: 500, rework: 0 })
  })
})
