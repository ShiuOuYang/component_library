import { describe, expect, it } from 'vitest'
import { checkContainerReturn, containerBalances, findContainerType, partnerBalance, totalOutstanding, type ContainerMove } from '@/components/library/shared/containerLedger'

const mv = (partner: string, type: string, kind: 'out' | 'in', qty: number): ContainerMove => ({ id: `${partner}${type}${kind}${qty}`, partner, type, kind, qty, at: 0 })

describe('containerLedger', () => {
  const moves = [mv('A', 'TOTE', 'out', 20), mv('A', 'tote', 'in', 5), mv('B', 'TOTE', 'out', 8), mv('A', 'PLT', 'out', 2), mv('B', 'TOTE', 'in', 8)]

  it('finds container types case-insensitively', () => {
    expect(findContainerType([{ code: 'TOTE', name: '周轉箱' }], ' tote ')?.name).toBe('周轉箱')
    expect(findContainerType([], 'X')).toBeNull()
  })

  it('computes balances per partner and type', () => {
    expect(containerBalances(moves)).toEqual([
      { partner: 'A', type: 'TOTE', out: 20, in: 5, balance: 15 },
      { partner: 'B', type: 'TOTE', out: 8, in: 8, balance: 0 },
      { partner: 'A', type: 'PLT', out: 2, in: 0, balance: 2 },
    ])
    expect(partnerBalance(moves, 'A', 'tote')).toBe(15)
    expect(partnerBalance(moves, 'C', 'TOTE')).toBe(0)
    expect(totalOutstanding(moves)).toEqual([
      { type: 'TOTE', balance: 15 },
      { type: 'PLT', balance: 2 },
    ])
  })

  it('rejects returning more than the partner holds', () => {
    expect(checkContainerReturn(moves, 'A', 'TOTE', 15)).toBeNull()
    expect(checkContainerReturn(moves, 'A', 'TOTE', 16)).toBe('over')
    expect(checkContainerReturn(moves, 'B', 'TOTE', 1)).toBe('over')
  })
})
