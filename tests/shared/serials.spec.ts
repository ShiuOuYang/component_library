import { describe, expect, it } from 'vitest'
import { checkSerial, findDuplicateSerials, normalizeSerial, serialsToCsv, serialsToText } from '@/components/library/shared/serials'

describe('serials', () => {
  it('normalizeSerial 去掉控制字元與空白、轉大寫', () => {
    expect(normalizeSerial(' sn001\r\n')).toBe('SN001')
    expect(normalizeSerial('\u0002ab-1\u0003')).toBe('AB-1')
    expect(normalizeSerial('ab', { uppercase: false })).toBe('ab')
  })

  it('checkSerial：空、格式（整串、不受 g 旗標影響）、重複、自訂規則', () => {
    expect(checkSerial('', [])).toEqual({ ok: false, reason: 'empty' })
    const g = /SN\d{3}/g
    expect(checkSerial('SN001', [], { pattern: g }).ok).toBe(true)
    expect(checkSerial('SN001', [], { pattern: g }).ok).toBe(true)
    expect(checkSerial('XSN001', [], { pattern: g })).toEqual({ ok: false, reason: 'pattern' })
    expect(checkSerial('SN001', ['SN000', 'SN001'])).toEqual({ ok: false, reason: 'duplicate', index: 1 })
    const validate = (code: string) => (code.endsWith('9') ? 'no nines' : true)
    expect(checkSerial('SN009', [], { validate })).toEqual({ ok: false, reason: 'invalid', message: 'no nines' })
    expect(checkSerial('SN008', [], { validate })).toEqual({ ok: true })
  })

  it('findDuplicateSerials 與匯出', () => {
    expect(findDuplicateSerials(['A', 'B', 'A', 'C', 'B', 'A'])).toEqual(['A', 'B'])
    expect(serialsToText(['A', 'B'])).toBe('A\nB')
    const csv = serialsToCsv(['007', 'X"1'], { header: ['No', 'SN'], extra: { Box: 'C,1' } })
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv.slice(1).split('\r\n')).toEqual(['No,SN,Box', '1,"=""007""","C,1"', '2,"=""X""""1""","C,1"', ''])
    expect(serialsToCsv(['007'], { excelText: false }).slice(1)).toBe('No,Serial\r\n1,007\r\n')
  })
})
