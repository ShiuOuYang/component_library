import { describe, expect, it } from 'vitest'
import { checkMergeLot, dateSpanDays, mergeLots, totalQty, type MergeLot } from '@/components/library/shared/lotMerge'

const a: MergeLot = { lot: 'L1', part: 'P-1', qty: 120, date: '2026-12-01', expiry: '2027-06-01' }
const b: MergeLot = { lot: 'L2', part: 'P-1', qty: 80.5, date: '2026-12-05', expiry: '2027-05-20' }

describe('lotMerge', () => {
  it('measures date span and totals', () => {
    expect(dateSpanDays(['2026-12-01', undefined, '2026-12-08'])).toBe(7)
    expect(dateSpanDays(['2026-12-01', 'bad'])).toBe(0)
    expect(totalQty([a, b])).toBe(200.5)
  })

  it('checks each lot against the rules', () => {
    expect(checkMergeLot([a], { ...b, lot: 'l1' })).toBe('duplicate')
    expect(checkMergeLot([a], { ...b, held: true })).toBe('held')
    expect(checkMergeLot([a], { ...b, part: 'P-2' })).toBe('part')
    expect(checkMergeLot([], a, { part: 'P-9' })).toBe('part')
    expect(checkMergeLot([a], b, { maxSpanDays: 3 })).toBe('span')
    expect(checkMergeLot([a], b, { maxQty: 200 })).toBe('qty')
    expect(checkMergeLot([a], b, { maxLots: 1 })).toBe('count')
    expect(checkMergeLot([a], b, { maxSpanDays: 7, maxQty: 200.5, maxLots: 2 })).toBeNull()
  })

  it('merges with the earliest date and expiry and keeps sources', () => {
    expect(mergeLots([a, b], 'M1')).toEqual({
      lot: 'M1',
      part: 'P-1',
      qty: 200.5,
      date: '2026-12-01',
      expiry: '2027-05-20',
      sources: [
        { lot: 'L1', qty: 120 },
        { lot: 'L2', qty: 80.5 },
      ],
    })
    expect(mergeLots([{ lot: 'X', part: 'P', qty: 1 }], 'M')).not.toHaveProperty('date')
  })
})
