import { describe, expect, it } from 'vitest'
import { checkReprint, normalizeReprintReasons, reprintByReason, reprintEntries, reprintNeedsAuthorization, type ReprintEntry } from '@/components/library/shared/labelReprint'

const h: ReprintEntry[] = [
  { serial: 'SN1', at: 30, reason: 'lost', copy: 3 },
  { serial: 'sn1 ', at: 10, reason: 'damaged', copy: 2 },
  { serial: 'SN2', at: 20, reason: 'damaged', copy: 2 },
]

describe('labelReprint', () => {
  it('reprintEntries matches serial loosely and sorts by time', () => {
    expect(reprintEntries(h, 'SN1').map((e) => e.copy)).toEqual([2, 3])
  })

  it('checkReprint: free → authorize → blocked, copy numbers', () => {
    expect(checkReprint([], ' SN9 ')).toMatchObject({ serial: 'SN9', count: 0, copy: 2, state: 'free', remainingFree: 1 })
    expect(checkReprint(h, 'SN2')).toMatchObject({ count: 1, copy: 3, state: 'authorize', remainingFree: 0 })
    expect(checkReprint(h, 'SN1', { max: 2 })).toMatchObject({ count: 2, state: 'blocked' })
    expect(checkReprint(h, 'SN1', { free: 5, max: 0 })).toMatchObject({ state: 'free', remainingFree: 3 })
    expect(checkReprint(h, 'SN1', { free: 0, max: 0 }).state).toBe('authorize')
  })

  it('reprintNeedsAuthorization, reasons and stats', () => {
    const free = checkReprint([], 'X')
    expect(reprintNeedsAuthorization(free)).toBe(false)
    expect(reprintNeedsAuthorization(free, { value: 'lost', label: 'Lost', authorize: true })).toBe(true)
    expect(reprintNeedsAuthorization(checkReprint(h, 'SN2'), null)).toBe(true)
    expect(normalizeReprintReasons(['A', { value: 'b', label: 'B', returnLabel: true }])).toEqual([
      { value: 'A', label: 'A' },
      { value: 'b', label: 'B', returnLabel: true },
    ])
    expect(reprintByReason(h)).toEqual({ lost: 1, damaged: 2 })
  })
})
