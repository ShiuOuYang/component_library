import { describe, expect, it } from 'vitest'
import { peakCell, radialHeatmap, sectorShare } from '@/components/library/charts/utils/radialHeatmap'

const rows = [
  { day: '一', hour: '08', n: 3 },
  { day: '一', hour: '08', n: 2 },
  { day: '一', hour: '09', n: 1 },
  { day: '二', hour: '09', n: 4 },
  { day: '二', hour: '10', n: 'x' },
  { day: null, hour: '10', n: 9 },
]

describe('radialHeatmap utils', () => {
  it('依圈與扇區彙總（預設 sum），格子依 ri*S+si 排列', () => {
    const r = radialHeatmap(rows, { ringField: 'day', sectorField: 'hour', valueField: 'n' })
    expect(r.rings).toEqual(['一', '二'])
    expect(r.sectors).toEqual(['08', '09', '10'])
    expect(r.cells).toHaveLength(6)
    expect(r.cells[0]).toMatchObject({ ring: '一', sector: '08', value: 5, count: 2 })
    expect(r.cells[1 * 3 + 1].value).toBe(4)
    // 只有非數字的格沒有值，但仍計列數
    expect(r.cells[1 * 3 + 2]).toMatchObject({ value: null, count: 1 })
    expect(r.cells[2].value).toBeNull()
    expect(r.ringTotals).toEqual([6, 4])
    expect(r.sectorTotals).toEqual([5, 5, 0])
    expect(r.domain).toEqual([1, 5])
  })

  it('mean、max、count 與給定順序', () => {
    const opts = { ringField: 'day', sectorField: 'hour', valueField: 'n' }
    expect(radialHeatmap(rows, { ...opts, aggregate: 'mean' }).cells[0].value).toBe(2.5)
    expect(radialHeatmap(rows, { ...opts, aggregate: 'max' }).cells[0].value).toBe(3)
    const c = radialHeatmap(rows, { ringField: 'day', sectorField: 'hour', rings: ['二', '三'], sectors: ['10'] })
    expect(c.rings).toEqual(['二', '三', '一'])
    expect(c.sectors).toEqual(['10', '08', '09'])
    expect(c.cells[0]).toMatchObject({ ring: '二', sector: '10', value: 1 })
    expect(c.cells[2 * 3 + 1].value).toBe(2)
  })

  it('最大格、扇區佔比、空資料與單一值的範圍', () => {
    const r = radialHeatmap(rows, { ringField: 'day', sectorField: 'hour', valueField: 'n' })
    expect(peakCell(r)).toMatchObject({ ring: '一', sector: '08' })
    expect(sectorShare(r, 0)).toBe(0.5)
    expect(sectorShare(r, 9)).toBe(0)
    const empty = radialHeatmap([], { ringField: 'a', sectorField: 'b' })
    expect(empty.cells).toHaveLength(0)
    expect(empty.domain).toEqual([0, 1])
    expect(peakCell(empty)).toBeNull()
    expect(sectorShare(empty, 0)).toBe(0)
    expect(radialHeatmap([{ a: 1, b: 2, v: 7 }], { ringField: 'a', sectorField: 'b', valueField: 'v' }).domain).toEqual([0, 7])
  })
})
