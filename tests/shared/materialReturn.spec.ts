import { describe, expect, it } from 'vitest'
import { checkReturnQty, findReturn, summarizeReturns, type MaterialReturn } from '@/components/library/shared/materialReturn'

const r = (id: string, item: string, destination: 'stock' | 'quarantine', at: number): MaterialReturn => ({
  id,
  item,
  part: 'P',
  issuedQty: 10,
  returnQty: 4,
  usedQty: 6,
  reason: 'excess',
  destination,
  at,
})

describe('materialReturn', () => {
  it('checkReturnQty', () => {
    expect(checkReturnQty(100, NaN)).toBe('invalid')
    expect(checkReturnQty(100, -1)).toBe('invalid')
    expect(checkReturnQty(100, 0)).toBe('zero')
    expect(checkReturnQty(100, 100.5)).toBe('over')
    expect(checkReturnQty(100, 100)).toBeNull()
    expect(checkReturnQty(100, 0.5)).toBeNull()
  })

  it('findReturn matches the item id case-insensitively', () => {
    const list = [r('1', 'RL-1', 'stock', 0)]
    expect(findReturn(list, ' rl-1 ')?.id).toBe('1')
    expect(findReturn(list, 'RL-2')).toBeNull()
  })

  it('summarizeReturns counts by destination since a time', () => {
    const list = [r('1', 'A', 'stock', 5), r('2', 'B', 'quarantine', 15), r('3', 'C', 'stock', 20)]
    expect(summarizeReturns(list)).toEqual({ count: 3, stock: 2, quarantine: 1 })
    expect(summarizeReturns(list, 10)).toEqual({ count: 2, stock: 1, quarantine: 1 })
  })
})
