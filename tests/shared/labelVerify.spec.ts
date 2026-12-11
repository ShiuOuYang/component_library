import { describe, expect, it } from 'vitest'
import { compareLabelValue, extractLabelValues, verifyLabel, type LabelField } from '@/components/library/shared/labelVerify'

const fields: LabelField[] = [
  { key: 'part', label: 'Part', expected: 'AB-100', prefix: 'P' },
  { key: 'lot', label: 'Lot', expected: 'L2412', prefix: '1T', ai: '10' },
  { key: 'qty', label: 'Qty', expected: 100, prefix: 'Q', ai: '30' },
  { key: 'exp', label: 'Expiry', expected: '2026-12-31', ai: '17', optional: true },
  { key: 'po', label: 'PO', expected: /PO\d{5}/, match: /^(PO\d+)$/ },
]

describe('labelVerify', () => {
  it('extracts values by GS1 AI, prefix and regex', () => {
    expect(extractLabelValues('(17)261231(10)L2412', fields)).toEqual([
      { key: 'lot', value: 'L2412' },
      { key: 'exp', value: '2026-12-31' },
    ])
    expect(extractLabelValues('10L2412~30100', fields, { separator: '~' })).toEqual([
      { key: 'lot', value: 'L2412' },
      { key: 'qty', value: '100' },
    ])
    expect(extractLabelValues('1TL2412', fields)).toEqual([{ key: 'lot', value: 'L2412' }])
    expect(extractLabelValues('pab-100', fields)).toEqual([{ key: 'part', value: 'ab-100' }])
    expect(extractLabelValues('PO12345', fields)).toEqual([{ key: 'part', value: 'O12345' }])
    expect(extractLabelValues('PO12345', fields.filter((f) => f.key !== 'part'))).toEqual([{ key: 'po', value: 'PO12345' }])
    expect(extractLabelValues('HELLO', fields)).toEqual([])
    expect(extractLabelValues('  ', fields)).toEqual([])
  })

  it('compares values', () => {
    expect(compareLabelValue('ab-100', ' AB-100 ')).toBe(true)
    expect(compareLabelValue(100, '0100')).toBe(true)
    expect(compareLabelValue(100, '')).toBe(false)
    expect(compareLabelValue(/L\d+/, 'L2412')).toBe(true)
    expect(compareLabelValue(/L\d+/, 'XL2412')).toBe(false)
    expect(compareLabelValue((v) => v.length === 3, 'abc')).toBe(true)
  })

  it('verifies the whole label', () => {
    const base = { part: 'AB-100', lot: 'L2412', po: 'PO12345' }
    expect(verifyLabel(fields, base).status).toBe('pending')
    expect(verifyLabel(fields, base).missing.map((m) => m.field.key)).toEqual(['qty'])
    expect(verifyLabel(fields, { ...base, qty: '100' }).status).toBe('pass')
    const bad = verifyLabel(fields, { ...base, qty: '90' })
    expect(bad.status).toBe('fail')
    expect(bad.mismatched.map((m) => m.field.key)).toEqual(['qty'])
    expect(verifyLabel(fields, { ...base, qty: '100', exp: '2026-11-30' }).status).toBe('fail')
  })
})
