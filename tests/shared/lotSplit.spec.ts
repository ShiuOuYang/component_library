import { describe, expect, it } from 'vitest'
import { checkLotSplit, childLotId, roundQty, splitByCount, splitByPack } from '@/components/library/shared/lotSplit'

describe('lotSplit', () => {
  it('splits by pack size with the remainder last, first or spread evenly', () => {
    expect(splitByPack(1250, 300)).toEqual([300, 300, 300, 300, 50])
    expect(splitByPack(1250, 300, { mode: 'remainder-first' })).toEqual([50, 300, 300, 300, 300])
    expect(splitByPack(1250, 300, { mode: 'even' })).toEqual([250, 250, 250, 250, 250])
    expect(splitByPack(1001, 300, { mode: 'even' })).toEqual([251, 250, 250, 250])
    expect(splitByPack(900, 300)).toEqual([300, 300, 300])
    expect(splitByPack(100, 300)).toEqual([100])
    expect(splitByPack(0, 300)).toEqual([])
    expect(splitByPack(100, 0)).toEqual([])
    expect(splitByPack(1000, 1, { maxLots: 99 })).toEqual([])
  })

  it('handles decimals without floating point drift', () => {
    expect(splitByPack(1.0, 0.3, { decimals: 1 })).toEqual([0.3, 0.3, 0.3, 0.1])
    expect(splitByPack(12.345, 5, { decimals: 3 })).toEqual([5, 5, 2.345])
    expect(splitByCount(1, 3, { decimals: 2 })).toEqual([0.34, 0.33, 0.33])
    expect(roundQty(0.1 + 0.2, 2)).toBe(0.3)
    expect(roundQty(2.5)).toBe(3)
  })

  it('splits by count', () => {
    expect(splitByCount(10, 3)).toEqual([4, 3, 3])
    expect(splitByCount(9, 3)).toEqual([3, 3, 3])
    expect(splitByCount(2, 3)).toEqual([])
    expect(splitByCount(10, 0)).toEqual([])
  })

  it('builds child lot ids', () => {
    expect(childLotId('L2412-001', 1)).toBe('L2412-001-01')
    expect(childLotId('L1', 12, '{parent}/{nnn}')).toBe('L1/012')
    expect(childLotId('L1', 3, '{parent}{a}')).toBe('L1C')
    expect(childLotId('L1', 27, '{parent}{a}')).toBe('L1AA')
    expect(childLotId('L1', 2, '{parent}.{n}')).toBe('L1.2')
    expect(childLotId('', 1, 'BOX-{nn}')).toBe('BOX-01')
  })

  it('checks a split', () => {
    expect(checkLotSplit(100, [60, 40])).toMatchObject({ sum: 100, remaining: 0, ok: true })
    expect(checkLotSplit(100, [60, 30])).toMatchObject({ remaining: 10, ok: false })
    expect(checkLotSplit(100, [60, 30], { allowPartial: true }).ok).toBe(true)
    expect(checkLotSplit(100, [60, 50], { allowPartial: true })).toMatchObject({ remaining: -10, ok: false })
    expect(checkLotSplit(100, [100, 0, null])).toMatchObject({ invalid: [1, 2], ok: false })
    expect(checkLotSplit(100, [70, 30], { maxQty: 60 })).toMatchObject({ overMax: [0], ok: false })
    expect(checkLotSplit(0.3, [0.1, 0.2], { decimals: 1 })).toMatchObject({ sum: 0.3, remaining: 0, ok: true })
    expect(checkLotSplit(100, []).ok).toBe(false)
  })
})
