import { describe, expect, it } from 'vitest'
import { labelEvery, punchCardGrid, punchPeak, punchRadius, punchStep } from '@/components/library/charts/utils/punchCard'

describe('punchCard 工具', () => {
  it('punchCardGrid：加總重複、數字欄排序、略過負值與不在清單的列', () => {
    const g = punchCardGrid([
      { row: '一', col: 10, value: 2 },
      { row: '一', col: 2, value: 3 },
      { row: '一', col: 2, value: 4 },
      { row: '二', col: 10, value: -1 },
      { row: '二', col: 6, value: 5 },
    ])
    expect(g.rows).toEqual(['一', '二'])
    expect(g.cols).toEqual(['2', '6', '10'])
    expect(g.values).toEqual([
      [7, 0, 2],
      [0, 5, 0],
    ])
    expect(g.rowTotals).toEqual([9, 5])
    expect(g.colTotals).toEqual([7, 5, 2])
    expect(g.total).toBe(14)
    expect(g.max).toBe(7)
    const o = punchCardGrid([{ row: 'a', col: 'x', value: 1 }, { row: 'z', col: 'y', value: 1 }], { rows: ['b', 'a'], cols: ['y', 'x'] })
    expect(o.values).toEqual([
      [0, 0],
      [0, 1],
    ])
  })

  it('punchRadius、punchPeak', () => {
    expect(punchRadius(100, 100, 10)).toBe(10)
    expect(punchRadius(25, 100, 10)).toBe(5)
    expect(punchRadius(0.01, 100, 10)).toBe(1.5)
    expect(punchRadius(0, 100, 10)).toBe(0)
    const g = punchCardGrid([
      { row: 'a', col: 'x', value: 3 },
      { row: 'b', col: 'y', value: 8 },
      { row: 'b', col: 'x', value: 8 },
    ])
    expect(punchPeak(g)).toEqual({ r: 1, c: 0, row: 'b', col: 'x', value: 8 })
    expect(punchPeak(punchCardGrid([]))).toBeNull()
  })

  it('punchStep 停在邊界；labelEvery', () => {
    const g = punchCardGrid([
      { row: 'a', col: 1, value: 1 },
      { row: 'b', col: 2, value: 1 },
      { row: 'c', col: 3, value: 1 },
    ])
    expect(punchStep(g, 0, 0, 'left')).toEqual({ r: 0, c: 0 })
    expect(punchStep(g, 0, 0, 'down')).toEqual({ r: 1, c: 0 })
    expect(punchStep(g, 2, 1, 'down')).toEqual({ r: 2, c: 1 })
    expect(punchStep(g, 1, 1, 'rowEnd')).toEqual({ r: 1, c: 2 })
    expect(punchStep(g, 1, 2, 'rowStart')).toEqual({ r: 1, c: 0 })
    expect(labelEvery(24, 20, 30)).toBe(2)
    expect(labelEvery(24, 40, 30)).toBe(1)
  })
})
