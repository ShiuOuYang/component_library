import { describe, expect, it } from 'vitest'
import { checkRework, reworkByReason, reworkEntries, sameSerial, type ReworkEntry } from '@/components/library/shared/reworkLimit'

const history: ReworkEntry[] = [
  { serial: 'SN001', at: 300, reason: 'Short' },
  { serial: 'sn001 ', at: 100, reason: 'Open' },
  { serial: 'SN002', at: 200, reason: 'Short' },
]

describe('reworkLimit', () => {
  it('matches serials loosely and sorts entries by time', () => {
    expect(sameSerial(' sn001', 'SN001 ')).toBe(true)
    expect(reworkEntries(history, 'SN001').map((e) => e.at)).toEqual([100, 300])
    expect(reworkEntries(history, 'SN999')).toEqual([])
  })

  it('checks the remaining reworks against the limit', () => {
    expect(checkRework(history, 'SN999', 2)).toMatchObject({ count: 0, remaining: 2, state: 'ok' })
    expect(checkRework(history, 'SN002', 2)).toMatchObject({ count: 1, remaining: 1, state: 'last' })
    expect(checkRework(history, ' SN001 ', 2)).toMatchObject({ serial: 'SN001', count: 2, remaining: 0, state: 'exceeded' })
    expect(checkRework(history, 'SN001', 3).state).toBe('last')
    expect(checkRework(history, 'SN001', 0)).toMatchObject({ count: 2, remaining: Infinity, state: 'ok' })
  })

  it('counts reworks by reason', () => {
    expect(reworkByReason(history)).toEqual([
      { reason: 'Short', count: 2 },
      { reason: 'Open', count: 1 },
    ])
    expect(reworkByReason([{ serial: 'A', at: 0 }])).toEqual([{ reason: '', count: 1 }])
  })
})
