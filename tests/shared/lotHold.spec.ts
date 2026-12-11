import { describe, expect, it } from 'vitest'
import { activeHolds, isLotHeld, lotHoldEntries, lotHoldState, type LotHoldEntry } from '@/components/library/shared/lotHold'

const h: LotHoldEntry[] = [
  { lot: 'L1', action: 'hold', at: 10, reason: 'Contamination' },
  { lot: 'l2', action: 'hold', at: 20, reason: 'Wrong spec' },
  { lot: 'L1 ', action: 'release', at: 30, reason: 'OK after sort' },
  { lot: 'L3', action: 'hold', at: 25 },
  { lot: 'L1', action: 'hold', at: 40, reason: 'Recheck' },
]

describe('lotHold', () => {
  it('lotHoldEntries matches loosely and sorts by time', () => {
    expect(lotHoldEntries(h, 'l1').map((e) => e.at)).toEqual([10, 30, 40])
  })

  it('lotHoldState uses the last entry', () => {
    const s = lotHoldState(h, ' L1 ')
    expect(s).toMatchObject({ lot: 'L1', held: true })
    expect(s.hold?.reason).toBe('Recheck')
    expect(lotHoldState(h.slice(0, 3), 'L1')).toMatchObject({ held: false, hold: null })
    expect(lotHoldState([], 'X')).toMatchObject({ held: false, entries: [] })
    expect(isLotHeld(h, 'L2')).toBe(true)
    expect(isLotHeld(h, 'L9')).toBe(false)
  })

  it('activeHolds lists currently held lots, newest first; same-time order keeps input order', () => {
    expect(activeHolds(h).map((e) => e.lot.trim().toUpperCase())).toEqual(['L1', 'L3', 'L2'])
    const sameTime: LotHoldEntry[] = [
      { lot: 'A', action: 'hold', at: 5 },
      { lot: 'A', action: 'release', at: 5 },
    ]
    expect(activeHolds(sameTime)).toEqual([])
    expect(isLotHeld(sameTime, 'A')).toBe(false)
  })
})
