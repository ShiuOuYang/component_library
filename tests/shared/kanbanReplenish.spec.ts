import { describe, expect, it } from 'vitest'
import { findCard, openRequest, openRequests, replenishState, summarizeReplenish, type KanbanCard, type ReplenishRequest } from '@/components/library/shared/kanbanReplenish'

const M = 60_000
const cards: KanbanCard[] = [{ id: 'KB-01', part: 'P1' }, { id: 'KB-02', part: 'P2' }]
const reqs: ReplenishRequest[] = [
  { id: 'a', cardId: 'KB-01', at: 0, status: 'delivered', deliveredAt: 20 * M },
  { id: 'b', cardId: 'kb-01', at: 30 * M, status: 'open' },
  { id: 'c', cardId: 'KB-02', at: 10 * M, status: 'open' },
  { id: 'd', cardId: 'KB-02', at: 5 * M, status: 'cancelled' },
  { id: 'e', cardId: 'KB-03', at: 0, status: 'delivered', deliveredAt: 40 * M },
]

describe('kanbanReplenish', () => {
  it('findCard / openRequest are case-insensitive', () => {
    expect(findCard(cards, ' kb-02 ')?.part).toBe('P2')
    expect(findCard(cards, 'KB-09')).toBeNull()
    expect(openRequest(reqs, 'KB-01')?.id).toBe('b')
    expect(openRequest(reqs, 'KB-03')).toBeNull()
  })

  it('replenishState and openRequests order', () => {
    expect(replenishState(reqs[1], 50 * M, 30 * M)).toBe('waiting')
    expect(replenishState(reqs[1], 61 * M, 30 * M)).toBe('late')
    expect(replenishState(reqs[0], 99 * M, 30 * M)).toBe('delivered')
    expect(replenishState(reqs[3], 99 * M, 30 * M)).toBe('cancelled')
    expect(openRequests(reqs).map((r) => r.id)).toEqual(['c', 'b'])
  })

  it('summarizeReplenish counts late and average lead time', () => {
    expect(summarizeReplenish(reqs, 45 * M, 30 * M)).toEqual({ open: 2, late: 1, delivered: 2, avgLeadMs: 30 * M })
    expect(summarizeReplenish([], 0, 1).avgLeadMs).toBeNull()
  })
})
