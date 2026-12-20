import { describe, expect, it } from 'vitest'
import { slopeDomain, slopeItems, slopeSummary, spreadLabels } from '@/components/library/charts/utils/slope'

describe('slope 工具', () => {
  it('slopeItems：方向、好壞、比例，略過缺值', () => {
    const items = slopeItems(
      [
        { name: 'A', from: 10, to: 12 },
        { name: 'B', from: 10, to: 9 },
        { name: 'C', from: 5, to: 5.05 },
        { name: 'D', from: null, to: 3 },
        { name: 'E', from: 0, to: 2 },
      ],
      { flatThreshold: 0.1 },
    )
    expect(items.map((i) => [i.name, i.direction, i.tone])).toEqual([
      ['A', 'up', 'better'],
      ['B', 'down', 'worse'],
      ['C', 'flat', 'neutral'],
      ['E', 'up', 'better'],
    ])
    expect(items[0].pct).toBeCloseTo(0.2)
    expect(items[3].pct).toBeNull()
    expect(items[3].index).toBe(4)
    // 越低越好、不分好壞
    expect(slopeItems([{ name: 'A', from: 10, to: 8 }], { higherIsBetter: false })[0].tone).toBe('better')
    expect(slopeItems([{ name: 'A', from: 10, to: 8 }], { higherIsBetter: null })[0].tone).toBe('neutral')
  })

  it('slopeDomain / slopeSummary', () => {
    const items = slopeItems([
      { name: 'A', from: 3, to: 9 },
      { name: 'B', from: 7, to: 1 },
      { name: 'C', from: 4, to: 6 },
    ])
    expect(slopeDomain(items)).toEqual([1, 9])
    expect(slopeDomain(slopeItems([{ name: 'A', from: 5, to: 5 }]))).toEqual([4.5, 5.5])
    expect(slopeDomain([])).toEqual([0, 1])
    const s = slopeSummary(items)
    expect([s.up, s.down, s.flat, s.better, s.worse]).toEqual([2, 1, 0, 2, 1])
    expect(s.maxUp?.name).toBe('A')
    expect(s.maxDown?.name).toBe('B')
  })

  it('spreadLabels：不重疊、盡量貼近原位、夾在範圍內、保留原順序', () => {
    expect(spreadLabels([10, 50, 90], 16, 0, 100)).toEqual([10, 50, 90])
    // 兩個擠在一起：以平均 50 為中心往上下推開
    expect(spreadLabels([50, 50], 16, 0, 100)).toEqual([42, 58])
    // 輸入順序打亂也回傳同順序
    expect(spreadLabels([52, 48], 16, 0, 100)).toEqual([58, 42])
    // 靠近邊界時整群往內推
    expect(spreadLabels([98, 99, 100], 10, 0, 100)).toEqual([80, 90, 100])
    // 擠一群後又和前一群重疊 → 再合併
    const out = spreadLabels([10, 20, 22, 24], 10, 0, 100)
    const sorted = [...out].sort((a, b) => a - b)
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(10 - 1e-9)
    expect(out[0]).toBeLessThan(out[1])
    // 放不下：從 lo 開始排
    expect(spreadLabels([5, 5, 5], 20, 0, 30)).toEqual([0, 20, 40])
    expect(spreadLabels([], 10, 0, 1)).toEqual([])
  })
})
