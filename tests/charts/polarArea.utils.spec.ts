import { describe, expect, it } from 'vitest'
import { polarAngles, polarAreaSectors, polarLabelStep, polarRadius, polarTicks } from '@/components/library/charts/utils/polarArea'

describe('polarArea utils', () => {
  it('依區段與組加總、order 補空區段、隱藏組', () => {
    const data = [
      { label: '1', value: 3, group: 'A' },
      { label: '1', value: 2, group: 'B' },
      { label: '1', value: 1, group: 'A' },
      { label: '3', value: 5, group: 'B' },
      { label: '3', value: null, group: 'A' },
      { label: '3', value: -4, group: 'A' },
    ]
    const r = polarAreaSectors(data, { order: ['0', '1', '2', '3'] })
    expect(r.sectors.map((s) => s.label)).toEqual(['0', '1', '2', '3'])
    expect(r.sectors.map((s) => s.total)).toEqual([0, 6, 0, 5])
    expect(r.groups).toEqual(['A', 'B'])
    expect(r.max).toBe(6)
    expect(r.sectors[1].parts).toEqual([
      { group: 'A', value: 4, start: 0, end: 4 },
      { group: 'B', value: 2, start: 4, end: 6 },
    ])
    const h = polarAreaSectors(data, { order: ['0', '1', '2', '3'], hidden: ['A'], groupOrder: ['B', 'A'] })
    expect(h.groups).toEqual(['B', 'A'])
    expect(h.sectors.map((s) => s.total)).toEqual([0, 2, 0, 5])
    expect(h.max).toBe(5)
    expect(polarAreaSectors([{ label: 'x', value: 1 }]).groups).toEqual([''])
  })

  it('半徑：平方根（面積正比）、線性、內圈', () => {
    expect(polarRadius(25, 100, 0, 100)).toBe(50)
    expect(polarRadius(25, 100, 0, 100, 'linear')).toBe(25)
    expect(polarRadius(0, 100, 10, 100)).toBe(10)
    expect(polarRadius(100, 100, 10, 100)).toBeCloseTo(100)
    // 有內圈時環的面積與數值成正比：一半數值 → 一半環面積
    const r = polarRadius(50, 100, 20, 100)
    expect(r * r - 400).toBeCloseTo((10000 - 400) / 2)
    expect(polarRadius(200, 100, 0, 100)).toBe(100)
    expect(polarRadius(5, 0, 7, 100)).toBe(7)
  })

  it('角度、標籤間隔、刻度', () => {
    const a = polarAngles(1, 4)
    expect(a.a0).toBeCloseTo(Math.PI / 2)
    expect(a.a1).toBeCloseTo(Math.PI)
    expect(a.mid).toBeCloseTo((3 * Math.PI) / 4)
    expect(polarAngles(0, 4, 0.5).a0).toBe(0.5)
    expect(polarLabelStep(24, 100)).toBe(2)
    expect(polarLabelStep(7, 100)).toBe(1)
    expect(polarLabelStep(0, 100)).toBe(1)
    expect(polarTicks(37, 4)).toEqual([10, 20, 30])
    expect(polarTicks(100, 4)).toEqual([25, 50, 75, 100])
    expect(polarTicks(0)).toEqual([])
  })
})
