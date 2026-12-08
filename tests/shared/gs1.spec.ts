import { describe, expect, it } from 'vitest'
import {
  buildGs1,
  formatGs1,
  gs1CheckDigit,
  GS1_GS,
  isValidGtin,
  lookupGs1Ai,
  parseGs1,
  parseGs1Date,
} from '@/components/library/shared/gs1'

const GS = GS1_GS

describe('check digits', () => {
  it('computes and validates GTIN / SSCC check digits', () => {
    expect(gs1CheckDigit('0950110153000')).toBe(3)
    expect(isValidGtin('09501101530003')).toBe(true)
    expect(isValidGtin('09501101530004')).toBe(false)
    expect(isValidGtin('4006381333931')).toBe(true) // EAN-13
    expect(isValidGtin('96385074')).toBe(true) // EAN-8
    expect(isValidGtin('123')).toBe(false)
    expect(gs1CheckDigit('00614141123456789')).toBe(0)
    expect(() => gs1CheckDigit('12a')).toThrow()
  })
})

describe('parseGs1Date', () => {
  it('converts YYMMDD with day 00 and a century window', () => {
    expect(parseGs1Date('261231', 2026)).toBe('2026-12-31')
    expect(parseGs1Date('270200', 2026)).toBe('2027-02-28')
    expect(parseGs1Date('280200', 2026)).toBe('2028-02-29')
    expect(parseGs1Date('990101', 2026)).toBe('1999-01-01')
    expect(parseGs1Date('750101', 2026)).toBe('2075-01-01')
    expect(parseGs1Date('761301', 2026)).toBeNull()
    expect(parseGs1Date('260231', 2026)).toBeNull()
  })
})

describe('parseGs1', () => {
  it('parses the raw scanner format with a symbology identifier and GS separators', () => {
    const r = parseGs1(`]d201095011015300031726123110AB-123${GS}21SN0001${GS}3025`, { referenceYear: 2026 })
    expect(r.ok).toBe(true)
    expect(r.symbology).toBe(']d2')
    expect(r.elements.map((e) => [e.ai, e.raw])).toEqual([
      ['01', '09501101530003'],
      ['17', '261231'],
      ['10', 'AB-123'],
      ['21', 'SN0001'],
      ['30', '25'],
    ])
    expect(r.gtin).toBe('09501101530003')
    expect(r.expiry).toBe('2026-12-31')
    expect(r.lot).toBe('AB-123')
    expect(r.serial).toBe('SN0001')
    expect(r.quantity).toBe(25)
  })

  it('parses the human readable format', () => {
    const r = parseGs1('(00)006141411234567890(3103)001250(11)260115(10)L-77', { referenceYear: 2026 })
    expect(r.ok).toBe(true)
    expect(r.sscc).toBe('006141411234567890')
    const weight = r.elements.find((e) => e.ai === '3103')!
    expect(weight.value).toBe(1.25)
    expect(weight.unit).toBe('kg')
    expect(r.productionDate).toBe('2026-01-15')
    expect(r.lot).toBe('L-77')
  })

  it('accepts a substitute separator from keyboard-wedge scanners', () => {
    const r = parseGs1('0109501101530003' + '10LOT9~21S1', { separator: '~' })
    expect(r.lot).toBe('LOT9')
    expect(r.serial).toBe('S1')
    expect(r.ok).toBe(true)
  })

  it('reports check digit, date, length and unknown AI errors', () => {
    const bad = parseGs1('(01)09501101530004(17)261331')
    expect(bad.ok).toBe(false)
    expect(bad.errors.map((e) => [e.code, e.ai])).toEqual([
      ['check-digit', '01'],
      ['invalid-date', '17'],
    ])
    expect(bad.elements[0].valid).toBe(false)
    expect(bad.expiry).toBeUndefined()

    const short = parseGs1(`010950110153${GS}10A`)
    expect(short.errors[0]).toMatchObject({ code: 'too-short', ai: '01' })

    const long = parseGs1('10' + 'X'.repeat(21))
    expect(long.errors[0]).toMatchObject({ code: 'too-long', ai: '10' })

    const unknown = parseGs1('0109501101530003' + '9912')
    expect(unknown.errors).toEqual([])
    const reallyUnknown = parseGs1('010950110153000305ABC')
    expect(reallyUnknown.errors[0]).toMatchObject({ code: 'unknown-ai', ai: '05' })
    expect(reallyUnknown.gtin).toBe('09501101530003')

    expect(parseGs1('(01)09501101530003(01)09501101530003').errors[0].code).toBe('duplicate-ai')
    expect(parseGs1('(01)0950110153000A').errors.map((e) => e.code)).toContain('invalid-format')
    expect(parseGs1('').errors[0].code).toBe('empty')
    expect(parseGs1('(01)09501101530003junk').errors[0].code).toBe('too-long')
    expect(parseGs1('xx(01)09501101530003').ok).toBe(false)
  })

  it('looks up AIs of different lengths', () => {
    expect(lookupGs1Ai('01')?.key).toBe('gtin')
    expect(lookupGs1Ai('2401')?.ai).toBe('240')
    expect(lookupGs1Ai('7003')?.key).toBe('expiryTime')
    expect(lookupGs1Ai('3102')).toMatchObject({ ai: '3102', format: 'decimal', unit: 'kg' })
    expect(lookupGs1Ai('05')).toBeNull()
  })
})

describe('formatGs1 / buildGs1', () => {
  it('round-trips through the raw format', () => {
    const elements = [
      { ai: '01', raw: '09501101530003' },
      { ai: '10', raw: 'AB-123' },
      { ai: '17', raw: '261231' },
      { ai: '21', raw: 'S1' },
    ]
    expect(formatGs1(elements)).toBe('(01)09501101530003(10)AB-123(17)261231(21)S1')
    const raw = buildGs1(elements)
    expect(raw).toBe(`0109501101530003` + `10AB-123${GS}` + `17261231` + `21S1`)
    expect(parseGs1(raw).elements.map((e) => e.raw)).toEqual(elements.map((e) => e.raw))
    expect(buildGs1(elements, '|')).toContain('AB-123|17')
  })
})
