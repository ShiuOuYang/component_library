import { describe, expect, it } from 'vitest'
import { capacityOf, periodLoads, suggestLoadMoves, summarizeLoad, type LoadItem } from '@/components/library/charts/utils/capacityLoad'

const P = ['W1', 'W2', 'W3', 'W4']
let n = 0
const job = (order: string, period: string, hours: number, extra: Partial<LoadItem> = {}): LoadItem => ({ id: `j${++n}`, order, workCenter: 'A', period, hours, ...extra })

describe('capacityLoad', () => {
  it('產能：固定、逐期、沒有設定', () => {
    expect(capacityOf({ A: 100 }, 'A', 'W1')).toBe(100)
    expect(capacityOf({ A: { W1: 50 } }, 'A', 'W1')).toBe(50)
    expect(capacityOf({ A: { W1: 50 } }, 'A', 'W2')).toBe(0)
    expect(capacityOf({ A: -5 }, 'A', 'W1')).toBe(0)
    expect(capacityOf({}, 'B', 'W1')).toBe(0)
  })

  it('每期負荷、堆疊、利用率與超載', () => {
    const items = [job('O2', 'W1', 30), job('O1', 'W1', 50), job('O1', 'W1', 10), job('O3', 'W2', 120), job('X', 'W2', -5), { ...job('O1', 'W3', 40), workCenter: 'B' }]
    const loads = periodLoads(items, P, { A: { W1: 100, W2: 100, W3: 100, W4: 0 } }, 'A')
    expect(loads[0]).toMatchObject({ period: 'W1', load: 90, capacity: 100, overload: 0 })
    expect(loads[0].utilization).toBeCloseTo(0.9, 9)
    expect(loads[0].segments.map((s) => [s.order, s.hours])).toEqual([
      ['O2', 30],
      ['O1', 60],
    ]) // 依訂單第一次出現的順序
    expect(loads[1]).toMatchObject({ load: 120, overload: 20 })
    expect(loads[2]).toMatchObject({ load: 0, segments: [] }) // 別的工作中心不算
    expect(loads[3].utilization).toBeNull()
    const s = summarizeLoad(loads)
    expect(s).toMatchObject({ load: 210, capacity: 300, overloadedPeriods: 1, overload: 20 })
    expect(s.peak).toBeCloseTo(1.2, 9)
    expect(summarizeLoad([]).peak).toBeNull()
  })

  it('平準化建議：先往前、優先序低與時數小的先、不超過交期、固定的不動', () => {
    const items = [
      job('A1', 'W1', 80),
      job('B1', 'W2', 60, { priority: 5 }),
      job('B2', 'W2', 30),
      job('B3', 'W2', 25, { movable: false }),
      job('C1', 'W3', 40),
    ]
    const { moves, items: after } = suggestLoadMoves(items, P, { A: 100 }, 'A')
    // W2 = 115，超 15：先試 B2（priority 0、30 h）→ 往前 W1 只剩 20 放不下 → 往後 W3 剩 60 放得下
    expect(moves).toEqual([{ itemId: items[2].id, order: 'B2', hours: 30, from: 'W2', to: 'W3' }])
    expect(after.find((i) => i.id === items[2].id)!.period).toBe('W3')
    expect(items[2].period).toBe('W2') // 不改原陣列
    // 交期：不能往後 → 往前也放不下 → 換下一個
    const withDue = items.map((i) => (i.order === 'B2' ? { ...i, due: 'W2' } : i))
    const r2 = suggestLoadMoves(withDue, P, { A: 100 }, 'A')
    expect(r2.moves.map((m) => m.order)).toEqual(['B1']) // B1（60 h）往後到 W3（剩 60 h，剛好放得下）
    expect(r2.moves[0].to).toBe('W3')
    // 都放不下
    const r3 = suggestLoadMoves([job('X', 'W1', 150, { movable: false })], P, { A: 100 }, 'A')
    expect(r3.moves).toEqual([])
    // 往前優先
    const r4 = suggestLoadMoves([job('Y', 'W2', 120), job('Z', 'W2', 10)], P, { A: 100 }, 'A')
    expect(r4.moves).toEqual([expect.objectContaining({ order: 'Z', to: 'W1' })])
    // 交期不在期間清單裡：不限
    const r5 = suggestLoadMoves([job('Y', 'W1', 100), job('Z', 'W1', 10, { due: 'W9' })], P, { A: 100 }, 'A')
    expect(r5.moves[0].to).toBe('W2')
  })
})
