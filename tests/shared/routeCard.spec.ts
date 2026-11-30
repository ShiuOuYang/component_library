import { describe, expect, it } from 'vitest'
import { reportRoute, summarizeRoute, type RouteOp } from '@/components/library/shared/routeCard'

const OPS: RouteOp[] = [
  { id: 'a', seq: 10, name: 'A', good: 95, scrap: 5 },
  { id: 'b', seq: 20, name: 'B', good: 60, scrap: 2 },
  { id: 'c', seq: 30, name: 'C', startedAt: 1 },
  { id: 'd', seq: 40, name: 'D' },
]

describe('routeCard', () => {
  it('數量流向、狀態、良率與直通率', () => {
    const s = summarizeRoute(OPS, 100)
    expect(s.ops.map((o) => [o.op.id, o.received, o.wip, o.status])).toEqual([
      ['a', 100, 0, 'done'],
      ['b', 95, 33, 'running'],
      ['c', 60, 60, 'running'], // 有 startedAt
      ['d', 0, 0, 'pending'],
    ])
    expect(s.ops[0].yield).toBeCloseTo(0.95, 9)
    expect(s.ops[2].yield).toBeNull()
    expect(s.completed).toBe(0)
    expect(s.scrap).toBe(7)
    expect(s.wip).toBe(93)
    expect(s.cumulativeYield).toBeCloseTo(0.93, 9) // 1 − 7 / 100：做到一半也有意義
    expect(s.rty).toBeCloseTo(0.95 * (60 / 62), 9)
    expect(s.currentIds).toEqual(['b', 'c'])
    expect(s.doneCount).toBe(1)
  })

  it('等待中的站、超報、全部完成、沒有報工', () => {
    const waiting = summarizeRoute([{ id: 'a', seq: 10, name: 'A', good: 10 }, { id: 'b', seq: 20, name: 'B' }], 10)
    expect(waiting.ops[1].status).toBe('waiting')
    expect(waiting.currentIds).toEqual(['b'])
    const over = summarizeRoute([{ id: 'a', seq: 10, name: 'A', good: 12, scrap: 1 }], 10)
    expect(over.ops[0]).toMatchObject({ over: 3, wip: 0, status: 'done' })
    const done = summarizeRoute([{ id: 'a', seq: 10, name: 'A', good: 9, scrap: 1 }, { id: 'b', seq: 20, name: 'B', good: 9 }], 10)
    expect(done.completed).toBe(9)
    expect(done.cumulativeYield).toBeCloseTo(0.9, 9)
    expect(done.currentIds).toEqual([])
    const none = summarizeRoute([{ id: 'a', seq: 10, name: 'A', good: -3 }], 0)
    expect(none.ops[0].status).toBe('pending')
    expect(none.cumulativeYield).toBeNull()
    expect(none.rty).toBeNull()
    expect(summarizeRoute([], 10).completed).toBe(0)
  })

  it('報工', () => {
    const next = reportRoute(OPS, 100, 'b', 30, 3, { operator: '王', at: 5 }) as RouteOp[]
    expect(next.find((o) => o.id === 'b')).toMatchObject({ good: 90, scrap: 5, startedAt: 5, operator: '王' })
    expect(next.find((o) => o.id === 'a')).toBe(OPS[0])
    // 沒有開工時間的站：補上開工時間
    const d = reportRoute([{ id: 'x', seq: 1, name: 'x' }], 10, 'x', 1, 0) as RouteOp[]
    expect(typeof d[0].startedAt).toBe('number')
    expect(d[0].operator).toBeUndefined()
    expect(reportRoute(OPS, 100, 'b', 30, 4)).toBe('over')
    expect(reportRoute(OPS, 100, 'b', 0, 0)).toBe('invalid')
    expect(reportRoute(OPS, 100, 'b', 1.5, 0)).toBe('invalid')
    expect(reportRoute(OPS, 100, 'b', -1, 2)).toBe('invalid')
    expect(reportRoute(OPS, 100, 'zz', 1, 0)).toBe('invalid')
  })
})
