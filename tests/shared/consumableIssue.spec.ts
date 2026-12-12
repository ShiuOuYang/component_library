import { describe, expect, it } from 'vitest'
import { checkIssue, findConsumable, issuedQty, quotaLeft, summarizeIssues, type Consumable, type IssueRecord } from '@/components/library/shared/consumableIssue'

const items: Consumable[] = [
  { code: 'GLV-M', name: '手套 M', unit: '雙', quota: 2 },
  { code: 'BLADE', name: '刀片', quota: 1, exchange: true },
  { code: 'WIPE', name: '擦拭布' },
]
const r = (person: string, code: string, at: number, qty = 1): IssueRecord => ({ id: `${person}${code}${at}`, person, code, qty, at })

describe('consumableIssue', () => {
  it('finds items and counts what a person took in the period', () => {
    const recs = [r('amy', 'GLV-M', 100), r('AMY', 'glv-m', 200), r('bob', 'GLV-M', 300), r('amy', 'GLV-M', 50)]
    expect(findConsumable(items, ' blade ')?.name).toBe('刀片')
    expect(findConsumable(items, 'X')).toBeNull()
    expect(issuedQty(recs, 'Amy', 'GLV-M', 100)).toBe(2)
    expect(issuedQty(recs, 'Amy', 'GLV-M')).toBe(3)
    expect(quotaLeft(items[0]!, recs, 'amy', 100)).toBe(0)
    expect(quotaLeft(items[0]!, recs, 'bob', 100)).toBe(1)
    expect(quotaLeft(items[2]!, recs, 'amy')).toBeNull()
  })

  it('checks person, unknown codes and quota', () => {
    const recs = [r('amy', 'GLV-M', 100)]
    expect(checkIssue(items, recs, { person: ' ', code: 'GLV-M' })).toBe('person')
    expect(checkIssue(items, recs, { person: 'amy', code: 'NOPE' })).toBe('unknown')
    expect(checkIssue(items, recs, { person: 'amy', code: 'GLV-M' })).toBeNull()
    expect(checkIssue(items, recs, { person: 'amy', code: 'GLV-M', qty: 2 })).toBe('quota')
    expect(checkIssue(items, recs, { person: 'amy', code: 'GLV-M', qty: 2, since: 200 })).toBeNull()
    expect(checkIssue(items, recs, { person: 'amy', code: 'WIPE', qty: 99 })).toBeNull()
  })

  it('summarizes the period', () => {
    const recs = [r('amy', 'GLV-M', 100), r('bob', 'GLV-M', 200, 2), r('amy', 'WIPE', 300), r('amy', 'WIPE', 10)]
    expect(summarizeIssues(recs, 100)).toEqual([
      { code: 'GLV-M', qty: 3, people: 2 },
      { code: 'WIPE', qty: 1, people: 1 },
    ])
  })
})
