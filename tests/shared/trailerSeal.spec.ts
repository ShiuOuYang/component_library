import { describe, expect, it } from 'vitest'
import { nextSealRecordId, sealCompare, sealInUse, sealNormalize, sealVerify, type SealRecord } from '@/components/library/shared/trailerSeal'

const rec = (over: Partial<SealRecord>): SealRecord => ({ id: 'SH-261218-001', trailer: 'TGHU1234567', seals: ['A100', 'A101'], sealedAt: 0, status: 'sealed', ...over })

describe('trailerSeal', () => {
  it('normalizes codes', () => {
    expect(sealNormalize(' tghu 123456 7 ')).toBe('TGHU1234567')
  })

  it('compares expected and found seals', () => {
    expect(sealCompare(['A100', 'a101'], ['a100 ', 'B9'])).toEqual({ missing: ['A101'], unexpected: ['B9'] })
    expect(sealCompare(['A1'], ['a1'])).toEqual({ missing: [], unexpected: [] })
  })

  it('verifies trailer, seals and condition', () => {
    expect(sealVerify(rec({}), { trailer: 'tghu 1234567', found: ['A101', 'A100'], intact: true })).toEqual([])
    expect(sealVerify(rec({}), { trailer: 'XXXX', found: ['A100', 'Z1'], intact: false })).toEqual([
      { kind: 'trailer', found: 'XXXX' },
      { kind: 'missing', seal: 'A101' },
      { kind: 'unexpected', seal: 'Z1' },
      { kind: 'damaged' },
    ])
  })

  it('finds reused seals and numbers shipments', () => {
    const list = [rec({}), rec({ id: 'SH-261218-004', seals: ['C1'] }), rec({ id: 'SH-261217-002', seals: ['D1'] })]
    expect(sealInUse(list, 'c1')?.id).toBe('SH-261218-004')
    expect(sealInUse(list, 'Q')).toBeUndefined()
    expect(nextSealRecordId(list, new Date(2026, 11, 18).getTime())).toBe('SH-261218-005')
    expect(nextSealRecordId([], new Date(2026, 11, 18).getTime())).toBe('SH-261218-001')
  })
})
