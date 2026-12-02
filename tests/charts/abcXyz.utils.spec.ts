import { describe, expect, it } from 'vitest'
import { abcClass, abcXyz, demandCv, itemValue, xyzClass } from '@/components/library/charts/utils/abcXyz'

describe('abcXyz utils', () => {
  it('ABC 依不含自己的累計占比、XYZ 依 CV', () => {
    expect(abcClass(0)).toBe('A')
    expect(abcClass(0.79)).toBe('A')
    expect(abcClass(0.8)).toBe('B')
    expect(abcClass(0.95)).toBe('C')
    expect(abcClass(0.6, [0.5, 0.7])).toBe('B')
    expect(xyzClass(0.5)).toBe('X')
    expect(xyzClass(1)).toBe('Y')
    expect(xyzClass(1.01)).toBe('Z')
    expect(xyzClass(Infinity)).toBe('Z')
    expect(xyzClass(0.3, [0.2, 0.4])).toBe('Y')
  })

  it('平均與 CV（母體標準差）', () => {
    expect(demandCv([10, 10, 10])).toEqual({ mean: 10, cv: 0 })
    expect(demandCv([5, 15])).toEqual({ mean: 10, cv: 0.5 })
    expect(demandCv([0, 0, 30]).cv).toBeCloseTo(Math.SQRT2, 6)
    expect(demandCv([0, 0])).toEqual({ mean: 0, cv: Infinity })
    expect(demandCv([])).toEqual({ mean: 0, cv: Infinity })
    expect(demandCv([NaN, 4, 4])).toEqual({ mean: 4, cv: 0 })
  })

  it('金額：value 優先，否則需求總量 × 單價（沒給單價當 1）', () => {
    expect(itemValue({ id: 'a', demand: [1, 2], unitCost: 10 })).toBe(30)
    expect(itemValue({ id: 'a', demand: [1, 2, NaN] })).toBe(3)
    expect(itemValue({ id: 'a', demand: [1], value: 99 })).toBe(99)
    expect(itemValue({ id: 'a', demand: [1], value: -5 })).toBe(0)
  })

  it('完整分類：排序、累計、9 格', () => {
    const r = abcXyz([
      { id: 'd', demand: [5], value: 5 },
      { id: 'a', name: 'Alpha', demand: [10, 10], value: 50 },
      { id: 'c', demand: [0, 0, 30], value: 15 },
      { id: 'b', demand: [0, 20], value: 30 },
      { id: 'e', demand: [0, 0], value: 0 },
    ])
    expect(r.total).toBe(100)
    expect(r.rows.map((x) => `${x.id}${x.abc}${x.xyz}${x.rank}`)).toEqual(['aAX1', 'bAY2', 'cBZ3', 'dCX4', 'eCZ5'])
    expect(r.rows[0]).toMatchObject({ name: 'Alpha', share: 0.5, cumShare: 0.5 })
    expect(r.rows[3].name).toBe('d')
    expect(r.cells.map((c) => c.abc + c.xyz)).toEqual(['AX', 'AY', 'AZ', 'BX', 'BY', 'BZ', 'CX', 'CY', 'CZ'])
    expect(r.cells[0]).toEqual({ abc: 'A', xyz: 'X', count: 1, value: 50, share: 0.5, ids: ['a'] })
    expect(r.cells[8].ids).toEqual(['e'])
    // 自訂門檻
    const r2 = abcXyz(
      [
        { id: 'a', demand: [5, 15], value: 60 },
        { id: 'b', demand: [1], value: 40 },
      ],
      { abc: [0.5, 0.9], xyz: [0.4, 2] },
    )
    expect(r2.rows.map((x) => x.abc + x.xyz)).toEqual(['AY', 'BX'])
    // 總金額 0：全部 C；同金額維持原順序
    expect(
      abcXyz([
        { id: 'x', demand: [1], value: 0 },
        { id: 'y', demand: [1], value: 0 },
      ]).rows.map((x) => x.id + x.abc + x.share),
    ).toEqual(['xC0', 'yC0'])
    expect(abcXyz([]).cells.every((c) => c.count === 0 && c.share === 0)).toBe(true)
  })
})
