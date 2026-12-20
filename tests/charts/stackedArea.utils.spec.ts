import { describe, expect, it } from 'vitest'
import { averageShare, peakShare, stackKeys, stackSeries } from '@/components/library/charts/utils/stackedArea'

const DATA = [
  { m: '1月', a: 6, b: 4, note: 'x' },
  { m: '2月', a: 2, b: 6 },
  { m: '3月', a: 0, b: 0 },
  { m: '4月', a: -3, b: '5' },
]

describe('stackedArea', () => {
  it('stackKeys：x 以外的數值欄位，依出現順序', () => {
    expect(stackKeys(DATA, 'm')).toEqual(['a', 'b'])
  })

  it('absolute：疊加、負值與缺值當 0、字串數字可用；domain 到最大總量', () => {
    const r = stackSeries(DATA, { xField: 'm', keys: ['a', 'b'] })
    expect(r.xs).toEqual(['1月', '2月', '3月', '4月'])
    expect(r.totals).toEqual([10, 8, 0, 5])
    expect(r.layers[1].points.map((p) => [p.y0, p.y1])).toEqual([
      [6, 10],
      [2, 8],
      [0, 0],
      [0, 5],
    ])
    expect(r.layers.map((l) => l.total)).toEqual([8, 15])
    expect(r.domain).toEqual([0, 10])
  })

  it('percent：每期換成佔比，總量 0 的期全為 0；stream：以 0 為中線上下對稱', () => {
    const p = stackSeries(DATA, { xField: 'm', keys: ['a', 'b'], mode: 'percent' })
    expect(p.layers[0].points.map((x) => x.y1)).toEqual([0.6, 0.25, 0, 0])
    expect(p.layers[1].points[0].y1).toBeCloseTo(1, 9)
    expect(p.domain).toEqual([0, 1])
    const s = stackSeries(DATA, { xField: 'm', keys: ['a', 'b'], mode: 'stream' })
    expect(s.layers[0].points[0]).toMatchObject({ y0: -5, y1: 1 })
    expect(s.layers[1].points[0]).toMatchObject({ y0: 1, y1: 5 })
    expect(s.domain).toEqual([-5, 5])
  })

  it('peakShare 與 averageShare（總量 0 的期略過）', () => {
    const r = stackSeries(DATA, { xField: 'm', keys: ['a', 'b'] })
    expect(peakShare(r.layers[0])).toBe(0)
    expect(peakShare(r.layers[1])).toBe(3)
    expect(averageShare(r.layers[0], r.totals)).toBeCloseTo((0.6 + 0.25 + 0) / 3, 9)
    expect(peakShare(stackSeries([{ m: 'x', a: 0 }], { xField: 'm', keys: ['a'] }).layers[0])).toBe(-1)
  })
})
