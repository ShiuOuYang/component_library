import { describe, expect, it } from 'vitest'
import { checkerAllowed, compareEntries, missingEntries, normalizeEntry, sameEntry, type DualVerifyField } from '@/components/library/shared/dualVerify'

const temp: DualVerifyField = { id: 'temp', label: 'Temp', tolerance: 0.5 }
const lot: DualVerifyField = { id: 'lot', label: 'Lot', type: 'text' }
const qty: DualVerifyField = { id: 'qty', label: 'Qty' }

describe('dualVerify', () => {
  it('sameEntry compares numbers with tolerance and text loosely', () => {
    expect(sameEntry(temp, '180', '180.5')).toBe(true)
    expect(sameEntry(temp, '180', '180.6')).toBe(false)
    expect(sameEntry(qty, '12', '12.0')).toBe(true)
    expect(sameEntry(qty, '12', '13')).toBe(false)
    expect(sameEntry(qty, '12', 'abc')).toBe(false)
    expect(sameEntry(lot, 'lot 2026-a', ' LOT2026-A ')).toBe(true)
    expect(sameEntry(lot, 'LOT1', 'LOT2')).toBe(false)
    expect(sameEntry(lot, '', '')).toBe(false)
    expect(normalizeEntry(' a b ')).toBe('AB')
  })

  it('compareEntries and missingEntries return field ids', () => {
    const fields = [temp, lot, qty]
    expect(compareEntries(fields, { temp: '180', lot: 'L1', qty: '5' }, { temp: '180.2', lot: 'l1', qty: '6' })).toEqual(['qty'])
    expect(missingEntries(fields, { temp: '180', lot: ' ', qty: 'x' })).toEqual(['lot', 'qty'])
    expect(missingEntries(fields, { temp: '1', lot: 'A', qty: '2' })).toEqual([])
  })

  it('checkerAllowed rejects the performer and wrong roles', () => {
    const a = { id: 'E1', name: 'A', role: 'operator' }
    const b = { id: 'E2', name: 'B', role: 'leader' }
    expect(checkerAllowed(a, a)).toBe('self')
    expect(checkerAllowed(a, b)).toBe('ok')
    expect(checkerAllowed(a, b, ['qa'])).toBe('role')
    expect(checkerAllowed(a, b, ['qa', 'leader'])).toBe('ok')
    expect(checkerAllowed(null, a, [])).toBe('ok')
  })
})
