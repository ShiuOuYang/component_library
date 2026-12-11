import { describe, expect, it } from 'vitest'
import { checkNewPart, checkOldPart, currentPart, matchPartPattern, partUsed, replacementsOf, type PartReplacement } from '@/components/library/shared/partReplace'

const rec = (id: string, serial: string, position: string, oldPart: string, newPart: string, at: number): PartReplacement => ({ id, serial, position, oldPart, newPart, at })
const history = [
  rec('b', 'SN1', 'BAT', 'BAT-0002', 'BAT-0003', 20),
  rec('a', 'SN1', 'BAT', 'BAT-0001', 'BAT-0002', 10),
  rec('c', 'SN2', 'U12', 'IC-9', 'IC-10', 15),
]

describe('partReplace', () => {
  it('matchPartPattern: wildcard, case-insensitive, whole string, regex characters escaped', () => {
    expect(matchPartPattern('bat-1234', 'BAT-*')).toBe(true)
    expect(matchPartPattern('XBAT-1234', 'BAT-*')).toBe(false)
    expect(matchPartPattern('A1.B', 'A?.B')).toBe(false)
    expect(matchPartPattern('A?.B', 'a?.b')).toBe(true)
    expect(matchPartPattern('IC-77-R', 'IC-*-R')).toBe(true)
    expect(matchPartPattern('anything')).toBe(true)
    expect(matchPartPattern('anything', '')).toBe(true)
  })

  it('replacementsOf sorts one product oldest first', () => {
    expect(replacementsOf(history, ' sn1 ').map((r) => r.id)).toEqual(['a', 'b'])
    expect(replacementsOf(history, 'SN9')).toEqual([])
  })

  it('currentPart is the last installed part at the position', () => {
    expect(currentPart(history, 'SN1', 'bat')).toBe('BAT-0003')
    expect(currentPart(history, 'SN1', 'U12')).toBeNull()
  })

  it('partUsed counts both installed and removed serials', () => {
    expect(partUsed(history, 'bat-0001')).toBe(true)
    expect(partUsed(history, 'IC-10')).toBe(true)
    expect(partUsed(history, 'BAT-0099')).toBe(false)
  })

  it('checkOldPart compares with the record, and passes with no record', () => {
    expect(checkOldPart(history, 'SN1', 'BAT', 'bat-0003')).toBe(true)
    expect(checkOldPart(history, 'SN1', 'BAT', 'BAT-0002')).toBe(false)
    expect(checkOldPart(history, 'SN3', 'BAT', 'whatever')).toBe(true)
  })

  it('checkNewPart: same, pattern, used, ok', () => {
    const pos = { id: 'BAT', pattern: 'BAT-*' }
    expect(checkNewPart(history, pos, 'BAT-0003', 'bat-0003')).toBe('same')
    expect(checkNewPart(history, pos, 'BAT-0003', 'IC-1')).toBe('pattern')
    expect(checkNewPart(history, pos, 'BAT-0003', 'BAT-0001')).toBe('used')
    expect(checkNewPart(history, pos, 'BAT-0003', 'BAT-0100')).toBeNull()
    expect(checkNewPart(history, { id: 'X' }, 'A', 'B')).toBeNull()
  })
})
