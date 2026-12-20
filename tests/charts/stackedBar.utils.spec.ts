import { describe, expect, it } from 'vitest'
import { inferSeries, seriesTotals, stackDomain, stackLayout, stackStep } from '@/components/library/charts/utils/stackedBar'

const DATA = [
  { day: 'a', x: 2, y: 3, z: -1 },
  { day: 'b', x: 5, y: 0, z: 2 },
]
const S = [{ key: 'x' }, { key: 'y' }, { key: 'z' }]

describe('stackedBar 工具', () => {
  it('stacked：正值往上疊、負值往下疊；inferSeries', () => {
    expect(inferSeries(DATA, 'day').map((s) => s.key)).toEqual(['x', 'y', 'z'])
    const l = stackLayout(DATA, { categoryField: 'day', series: S })
    expect(l[0].segments.map((s) => [s.y0, s.y1])).toEqual([
      [0, 2],
      [2, 5],
      [-1, 0],
    ])
    expect(l[0].total).toBe(4)
    expect(l[0].segments[1].share).toBeCloseTo(0.6)
    expect(stackDomain(l)).toEqual([-1, 7])
  })

  it('percent、grouped、隱藏系列、依合計排序', () => {
    const p = stackLayout(DATA, { categoryField: 'day', series: S, mode: 'percent' })
    expect(p[1].segments.map((s) => +s.y1.toFixed(4))).toEqual([0.7143, 0.7143, 1])
    expect(stackDomain(p, 'percent')).toEqual([0, 1])
    const g = stackLayout(DATA, { categoryField: 'day', series: S, mode: 'grouped' })
    expect(g[0].segments.map((s) => [s.y0, s.y1])).toEqual([
      [0, 2],
      [0, 3],
      [-1, 0],
    ])
    const h = stackLayout(DATA, { categoryField: 'day', series: S, hidden: ['y'], sort: 'total-desc' })
    expect(h.map((c) => c.key)).toEqual(['b', 'a'])
    expect(h[0].segments.map((s) => s.series)).toEqual(['x', 'z'])
    expect(h[0].segments[1].seriesIndex).toBe(2)
    expect(seriesTotals(g).get('x')).toBe(7)
    expect(stackDomain([])).toEqual([0, 1])
  })

  it('stackStep：換類別時停在同一個系列，停在邊界', () => {
    const l = stackLayout([{ c: 'a', x: 1, y: 2 }, { c: 'b', y: 3 }], { categoryField: 'c', series: [{ key: 'x' }, { key: 'y' }] })
    expect(stackStep(l, 0, 1, 'right')).toEqual({ c: 1, s: 1 })
    expect(stackStep(l, 1, 1, 'right')).toEqual({ c: 1, s: 1 })
    expect(stackStep(l, 0, 0, 'up')).toEqual({ c: 0, s: 1 })
    expect(stackStep(l, 0, 1, 'up')).toEqual({ c: 0, s: 1 })
    expect(stackStep(l, 0, 0, 'down')).toEqual({ c: 0, s: 0 })
    expect(stackStep(l, 0, 0, 'last')).toEqual({ c: 1, s: 0 })
  })
})
