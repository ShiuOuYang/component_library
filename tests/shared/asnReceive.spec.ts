import { describe, expect, it } from 'vitest'
import {
  asnComplete,
  asnDiscrepancies,
  asnLineStatus,
  checkAsnReceive,
  findAsnLine,
  parseAsnLabel,
  type Asn,
  type AsnReceipt,
} from '@/components/library/shared/asnReceive'

const asn: Asn = {
  asn: 'ASN-1',
  lines: [
    { part: 'P-100', qty: 100 },
    { part: 'P-200', qty: 50 },
  ],
}
const r = (part: string, qty: number, damaged = 0): AsnReceipt => ({ id: `${part}-${qty}`, part, qty, ...(damaged ? { damaged } : {}), at: 0 })

describe('asnReceive', () => {
  it('finds lines and parses labels', () => {
    expect(findAsnLine(asn, ' p-200 ')?.qty).toBe(50)
    expect(findAsnLine(asn, 'X')).toBeNull()
    expect(parseAsnLabel('P-100|40|L1')).toEqual({ part: 'P-100', qty: 40, lot: 'L1' })
    expect(parseAsnLabel('P-100')).toEqual({ part: 'P-100' })
    expect(parseAsnLabel('P-100,abc')).toEqual({ part: 'P-100' })
    expect(parseAsnLabel('  ')).toBeNull()
  })

  it('classifies each line with tolerance', () => {
    const tol = { over: 10, under: 5 }
    const st = asnLineStatus(asn, [r('P-100', 96, 2), r('p-200', 30)], tol)
    expect(st.map((s) => s.state)).toEqual(['ok', 'short'])
    expect(st[0]).toMatchObject({ received: 96, damaged: 2, diff: -4, room: 14 })
    expect(asnLineStatus(asn, [r('P-100', 105)], tol)[0].state).toBe('over')
    expect(asnLineStatus(asn, [])[0].state).toBe('pending')
  })

  it('checks receipts and reports completion and discrepancies', () => {
    const recs = [r('P-100', 100)]
    expect(checkAsnReceive(asn, recs, 'P-300', 1)).toBe('notOnAsn')
    expect(checkAsnReceive(asn, recs, 'P-100', 1)).toBe('overLimit')
    expect(checkAsnReceive(asn, recs, 'P-100', 5, { over: 5 })).toBeNull()
    expect(asnComplete(asn, recs)).toBe(false)
    const all = [...recs, r('P-200', 50, 1)]
    expect(asnComplete(asn, all)).toBe(true)
    expect(asnDiscrepancies(asn, all).map((s) => s.line.part)).toEqual(['P-200'])
    expect(asnComplete({ asn: 'E', lines: [] }, [])).toBe(false)
  })
})
