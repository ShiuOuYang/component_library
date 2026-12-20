import { describe, expect, it } from 'vitest'
import { cycleDomain, cycleExtremes, cycleOrders, cyclePanels, cycleStep } from '@/components/library/charts/utils/cyclePlot'

const DATA = [
  { m: 'A', y: '2024', v: 10 },
  { m: 'B', y: '2024', v: 30 },
  { m: 'A', y: '2025', v: 20 },
  { m: 'B', y: '2025', v: 40 },
  { m: 'C', y: '2025', v: 5 },
  { m: 'C', y: '2024', v: 'x' },
]
const OPTS = { cycleField: 'm', orderField: 'y', valueField: 'v' }

describe('cyclePlot', () => {
  it('分組：點依期排列、略過非數字、平均與首尾變化；可指定組與期的順序', () => {
    expect(cycleOrders(DATA, OPTS)).toEqual(['2024', '2025'])
    const panels = cyclePanels(DATA, OPTS)
    expect(panels.map((p) => [p.key, p.points.map((x) => x.order), p.mean, p.change])).toEqual([
      ['A', ['2024', '2025'], 15, 10],
      ['B', ['2024', '2025'], 35, 10],
      ['C', ['2025'], 5, null],
    ])
    expect(panels[1].min).toBe(30)
    expect(panels[1].max).toBe(40)
    // 指定順序：期倒過來、多一個沒有資料的組；不在 orders 裡的期略過
    const custom = cyclePanels(DATA, { ...OPTS, cycleOrder: ['C', 'B', 'Z'], orders: ['2025'] })
    expect(custom.map((p) => [p.key, p.points.length, p.mean])).toEqual([
      ['C', 1, 5],
      ['B', 1, 40],
      ['Z', 0, null],
    ])
  })

  it('數值範圍含參考值、全部相同時留邊；平均最高與最低', () => {
    const panels = cyclePanels(DATA, OPTS)
    const [lo, hi] = cycleDomain(panels)
    expect(lo).toBeLessThan(5)
    expect(hi).toBeGreaterThan(40)
    expect(cycleDomain(panels, [100])[1]).toBeGreaterThan(100)
    expect(cycleDomain([])).toEqual([0, 1])
    expect(cycleDomain(cyclePanels([{ m: 'A', y: '1', v: 10 }], OPTS))).toEqual([9, 11])
    const { high, low } = cycleExtremes(panels)
    expect(high?.key).toBe('B')
    expect(low?.key).toBe('C')
  })

  it('鍵盤：左右逐點跨組、上下跳到相鄰組的同一期（沒有就停最後一點）', () => {
    const panels = cyclePanels(DATA, OPTS)
    expect(cycleStep(panels, 0, 1, 'next')).toEqual({ p: 1, i: 0 })
    expect(cycleStep(panels, 1, 0, 'prev')).toEqual({ p: 0, i: 1 })
    expect(cycleStep(panels, 0, 0, 'prev')).toEqual({ p: 0, i: 0 })
    expect(cycleStep(panels, 0, 0, 'nextPanel')).toEqual({ p: 1, i: 0 })
    // C 只有 2025：從 B 的 2024 往下跳，停在 C 的最後一點
    expect(cycleStep(panels, 1, 0, 'nextPanel')).toEqual({ p: 2, i: 0 })
    expect(cycleStep(panels, 2, 0, 'prevPanel')).toEqual({ p: 1, i: 1 })
    expect(cycleStep(panels, 2, 0, 'nextPanel')).toEqual({ p: 2, i: 0 })
    expect(cycleStep(panels, 1, 1, 'first')).toEqual({ p: 0, i: 0 })
    expect(cycleStep(panels, 0, 0, 'last')).toEqual({ p: 2, i: 0 })
    expect(cycleStep([], 0, 0, 'next')).toEqual({ p: 0, i: 0 })
  })
})
