import { describe, expect, it } from 'vitest'
import { chordGroupStats, chordMatrix, chordNet, chordTotal } from '@/components/library/charts/utils/chord'

const LINKS = [
  { source: '組裝', target: '測試', value: 30 },
  { source: '測試', target: '組裝', value: 12 },
  { source: '組裝', target: '測試', value: 5 },
  { source: '包裝', target: '組裝', value: 8 },
  { source: '組裝', target: '組裝', value: 4 },
  { source: '測試', target: '包裝', value: null },
  { source: '包裝', target: '測試', value: -3 },
]

describe('chord utils', () => {
  it('連結 → 矩陣：加總、order、自己到自己', () => {
    const d = chordMatrix(LINKS, { order: ['倉庫', '組裝'] })
    expect(d.names).toEqual(['倉庫', '組裝', '測試', '包裝'])
    expect(d.matrix[1][2]).toBe(35)
    expect(d.matrix[2][1]).toBe(12)
    expect(d.matrix[1][1]).toBe(0)
    expect(d.matrix[0]).toEqual([0, 0, 0, 0])
    expect(chordTotal(d)).toBe(55)
    const self = chordMatrix(LINKS, { includeSelf: true })
    expect(self.matrix[0][0]).toBe(4)
    expect(chordTotal(self)).toBe(59)
  })

  it('對象統計：流出、流入、往來對象依量排序、淨流量', () => {
    const d = chordMatrix(LINKS, { includeSelf: true })
    const s = chordGroupStats(d, 0)
    expect(s).toMatchObject({ name: '組裝', out: 35, in: 20, self: 4 })
    expect(s.partners).toEqual([
      { name: '測試', index: 1, out: 35, in: 12 },
      { name: '包裝', index: 2, out: 0, in: 8 },
    ])
    expect(chordNet(s)).toBe(-15)
    expect(chordGroupStats(d, 2).partners.map((p) => p.name)).toEqual(['組裝'])
  })
})
