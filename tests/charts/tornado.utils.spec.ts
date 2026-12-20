import { describe, expect, it } from 'vitest'
import { sortTornado, topShare, tornadoDomain, tornadoRows } from '@/components/library/charts/utils/tornado'

const data = [
  { name: '單價', low: 800, high: 1300, li: 95, hi: 105 },
  { name: '良率', low: 900, high: 1150 },
  { name: '人工', low: 1080, high: 960 },
  { name: '壞資料', low: 'x', high: 3 },
  { name: '', low: 1000, high: 1000 },
]

describe('tornado utils', () => {
  it('整理列：擺幅、占比、輸入文字、略過非數字、沒有名稱用序號', () => {
    const rows = tornadoRows(data, { labelField: 'name', lowField: 'low', highField: 'high', lowInputField: 'li', highInputField: 'hi', target: 950 })
    expect(rows.map((r) => r.label)).toEqual(['單價', '良率', '人工', '#5'])
    expect(rows.map((r) => r.swing)).toEqual([500, 250, 120, 0])
    expect(rows[0].share).toBeCloseTo(500 / 870)
    expect(rows[0].lowInput).toBe('95')
    expect(rows[1].lowInput).toBe('')
    expect(rows[2]).toMatchObject({ min: 960, max: 1080, crossesTarget: false })
    expect(rows.filter((r) => r.crossesTarget).map((r) => r.label)).toEqual(['單價', '良率'])
  })

  it('排序、前幾項占比、範圍', () => {
    const rows = tornadoRows([data[2], data[0], data[1]], { labelField: 'name', lowField: 'low', highField: 'high' })
    expect(sortTornado(rows).map((r) => r.label)).toEqual(['單價', '良率', '人工'])
    expect(sortTornado(rows, 'none').map((r) => r.label)).toEqual(['人工', '單價', '良率'])
    expect(topShare(sortTornado(rows), 2)).toBeCloseTo(750 / 870)
    const [lo, hi] = tornadoDomain(rows, 1000, 700)
    expect(lo).toBeCloseTo(700 - 30)
    expect(hi).toBeCloseTo(1300 + 30)
    expect(tornadoDomain([], 5)).toEqual([4.75, 5.25])
  })
})
