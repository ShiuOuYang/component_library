import { describe, expect, it } from 'vitest'
import { radialItems, radialMax, radialStatus, radialSummary, ringLayout, valueAngle } from '@/components/library/charts/utils/radialBar'

describe('radialBar 工具', () => {
  it('radialItems：達成率與狀態，略過缺值、負值當 0、可排序', () => {
    const items = radialItems([
      { name: 'A', value: 110, target: 100 },
      { name: 'B', value: 95, target: 100 },
      { name: 'C', value: 50, target: 100 },
      { name: 'D', value: null as unknown as number },
      { name: 'E', value: -5 },
      { name: 'F', value: 30, target: 0 },
    ])
    expect(items.map((i) => [i.name, i.status])).toEqual([
      ['A', 'good'],
      ['B', 'warning'],
      ['C', 'critical'],
      ['E', 'none'],
      ['F', 'none'],
    ])
    expect(items[0].ratio).toBeCloseTo(1.1)
    expect(items[3].value).toBe(0)
    expect(items[4].target).toBeNull()
    expect(items[3].index).toBe(4)
    expect(radialItems([{ name: 'x', value: 1 }, { name: 'y', value: 3 }, { name: 'z', value: 3 }], { sort: 'desc' }).map((i) => i.name)).toEqual(['y', 'z', 'x'])
    expect(radialStatus(85, 100, 0.8)).toBe('warning')
    expect(radialStatus(85, null)).toBe('none')
  })

  it('radialMax、valueAngle、radialSummary', () => {
    const items = radialItems([
      { name: 'A', value: 80, target: 120 },
      { name: 'B', value: 130, target: 100 },
    ])
    expect(radialMax(items)).toBe(130)
    expect(radialMax(items, 200)).toBe(200)
    expect(radialMax([])).toBe(1)
    expect(valueAngle(50, 100, 0, Math.PI)).toBeCloseTo(Math.PI / 2)
    expect(valueAngle(500, 100, 1, 2)).toBe(3)
    expect(valueAngle(-1, 100, 1, 2)).toBe(1)
    const s = radialSummary(items)
    expect(s.withTarget).toBe(2)
    expect(s.met).toBe(1)
    expect(s.meanRatio).toBeCloseTo((80 / 120 + 1.3) / 2)
    expect(radialSummary([]).meanRatio).toBeNull()
  })

  it('ringLayout：第 0 圈在最外，圈寬一致、留間隔', () => {
    const g = ringLayout(3, 100, 0.4, 5)
    expect(g[0].outer).toBe(100)
    expect(g[2].inner).toBeCloseTo(40)
    const band = g[0].outer - g[0].inner
    expect(g[1].outer - g[1].inner).toBeCloseTo(band)
    expect(g[0].inner - g[1].outer).toBeCloseTo(5)
    expect(ringLayout(0, 100)).toEqual([])
  })
})
