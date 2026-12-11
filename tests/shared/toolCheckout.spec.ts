import { describe, expect, it } from 'vitest'
import { activeLoan, findTool, loanState, loansOf, outstandingLoans, summarizeTools, type ToolItem, type ToolLoan } from '@/components/library/shared/toolCheckout'

const H = 3600_000
const tools: ToolItem[] = [
  { id: 'TW-01', name: 'Torque wrench 5Nm', category: 'torque' },
  { id: 'CAL-02', name: 'Caliper', category: 'gauge', loanMs: 2 * H },
  { id: 'MM-03', name: 'Multimeter' },
]
const loan = (id: string, toolId: string, borrower: string, at: number, dueAt: number, returnedAt?: number): ToolLoan => ({
  id,
  toolId,
  borrower,
  at,
  dueAt,
  ...(returnedAt !== undefined ? { returnedAt } : {}),
})

describe('toolCheckout', () => {
  it('findTool matches case-insensitively and trims', () => {
    expect(findTool(tools, ' tw-01 ')?.name).toBe('Torque wrench 5Nm')
    expect(findTool(tools, 'NOPE')).toBeNull()
  })

  it('activeLoan ignores returned loans', () => {
    const loans = [loan('a', 'TW-01', 'E1', 0, H, 10), loan('b', 'TW-01', 'E2', 20, H)]
    expect(activeLoan(loans, 'tw-01')?.id).toBe('b')
    expect(activeLoan(loans, 'CAL-02')).toBeNull()
    expect(activeLoan([loans[0]!], 'TW-01')).toBeNull()
  })

  it('loansOf lists open loans of one borrower, oldest first', () => {
    const loans = [loan('a', 'MM-03', 'e1', 50, H), loan('b', 'TW-01', 'E1', 10, H), loan('c', 'CAL-02', 'E1', 5, H, 6), loan('d', 'CAL-02', 'E2', 7, H)]
    expect(loansOf(loans, 'E1').map((l) => l.id)).toEqual(['b', 'a'])
    expect(loansOf(loans, 'E9')).toEqual([])
  })

  it('loanState: out, overdue, returned', () => {
    expect(loanState(loan('a', 'TW-01', 'E1', 0, 100), 100)).toBe('out')
    expect(loanState(loan('a', 'TW-01', 'E1', 0, 100), 101)).toBe('overdue')
    expect(loanState(loan('a', 'TW-01', 'E1', 0, 100, 500), 1000)).toBe('returned')
  })

  it('outstandingLoans puts overdue first, then by due time', () => {
    const loans = [loan('a', 'TW-01', 'E1', 0, 300), loan('b', 'CAL-02', 'E1', 0, 50), loan('c', 'MM-03', 'E2', 0, 200), loan('d', 'X', 'E2', 0, 10, 20)]
    expect(outstandingLoans(loans, 100).map((l) => l.id)).toEqual(['b', 'c', 'a'])
    expect(outstandingLoans(loans, 250).map((l) => l.id)).toEqual(['b', 'c', 'a'])
    expect(outstandingLoans(loans, 0).map((l) => l.id)).toEqual(['b', 'c', 'a'])
  })

  it('outstandingLoans: overdue loans come before ones not yet due', () => {
    const loans = [loan('a', 'TW-01', 'E1', 0, 100), loan('b', 'CAL-02', 'E1', 0, 500)]
    expect(outstandingLoans(loans, 200).map((l) => l.id)).toEqual(['a', 'b'])
  })

  it('summarizeTools counts out, overdue and available', () => {
    const loans = [loan('a', 'TW-01', 'E1', 0, 100), loan('b', 'CAL-02', 'E2', 0, 500), loan('c', 'MM-03', 'E2', 0, 50, 60)]
    expect(summarizeTools(tools, loans, 200)).toEqual({ total: 3, out: 2, overdue: 1, available: 1 })
    expect(summarizeTools(tools, [], 0)).toEqual({ total: 3, out: 0, overdue: 0, available: 3 })
  })
})
