import { describe, expect, it } from 'vitest'
import { largestArea, variwideDomain, variwideLayout } from '@/components/library'

const DATA = [
  { p: 'A', r: 1, q: 60 },
  { p: 'B', r: 4, q: 10 },
  { p: 'C', r: 2, q: 30 },
  { p: 'D', r: 3, q: 0 },
  { p: 'E', r: 'x', q: 5 },
]
const opts = { categoryField: 'p', valueField: 'r', weightField: 'q' }

describe('variwide utils', () => {
  it('寬度起訖、面積佔比、加權平均；略過無效列', () => {
    const l = variwideLayout(DATA, opts)
    expect(l.bars.map((b) => b.key)).toEqual(['A', 'B', 'C'])
    expect(l.totalWeight).toBe(100)
    expect(l.bars[1]).toMatchObject({ x0: 0.6, x1: 0.7, area: 40 })
    expect(l.bars[1].weightShare).toBeCloseTo(0.1)
    expect(l.totalArea).toBe(160)
    expect(l.weightedMean).toBeCloseTo(1.6)
    expect(l.bars[0].areaShare).toBeCloseTo(60 / 160)
    expect(l.bars[2].x1).toBe(1)
    expect(variwideLayout([], opts).weightedMean).toBeNull()
  })

  it('排序', () => {
    const keys = (sort: Parameters<typeof variwideLayout>[1]['sort']) => variwideLayout(DATA, { ...opts, sort }).bars.map((b) => b.key)
    expect(keys('value-desc')).toEqual(['B', 'C', 'A'])
    expect(keys('value-asc')).toEqual(['A', 'C', 'B'])
    expect(keys('weight-desc')).toEqual(['A', 'C', 'B'])
    expect(keys('area-desc')).toEqual(['A', 'C', 'B'])
    expect(variwideLayout(DATA, { ...opts, sort: 'area-desc' }).bars[0].x0).toBe(0)
  })

  it('數值軸範圍與面積最大', () => {
    const bars = variwideLayout(DATA, opts).bars
    expect(variwideDomain(bars)).toEqual([0, 4])
    expect(variwideDomain(bars, [6, null])).toEqual([0, 6])
    expect(variwideDomain([], [])).toEqual([0, 1])
    expect(variwideDomain(variwideLayout([{ p: 'N', r: -2, q: 1 }], opts).bars)).toEqual([-2, 0])
    expect(largestArea(bars)?.key).toBe('A')
    expect(largestArea([])).toBeNull()
  })
})
