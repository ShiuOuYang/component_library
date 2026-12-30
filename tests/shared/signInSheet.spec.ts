import { describe, expect, it } from 'vitest'
import { checkSignIn, findAttendee, isLate, signInStatus, type Attendee, type SignInRecord } from '@/components/library/shared/signInSheet'
import { countReads } from './countReads'

const roster: Attendee[] = [
  { id: 'E01', name: '王' },
  { id: 'E02', name: '林' },
  { id: 'E03', name: '陳' },
]
const rec = (id: string, extra: Partial<SignInRecord> = {}): SignInRecord => ({ id, name: id, at: 0, ...extra })

describe('signInSheet', () => {
  it('finds attendees and judges lateness', () => {
    expect(findAttendee(roster, ' e02 ')?.name).toBe('林')
    expect(findAttendee(roster, 'X')).toBeNull()
    expect(isLate(5 * 60_000, 0, 5)).toBe(false)
    expect(isLate(5 * 60_000 + 1, 0, 5)).toBe(true)
    expect(isLate(1, 0)).toBe(true)
  })

  it('rejects duplicates and, when walk-ins are not allowed, strangers', () => {
    const recs = [rec('E01')]
    expect(checkSignIn(roster, recs, 'e01')).toBe('duplicate')
    expect(checkSignIn(roster, recs, 'E02')).toBeNull()
    expect(checkSignIn(roster, recs, 'V99')).toBeNull()
    expect(checkSignIn(roster, recs, 'V99', false)).toBe('notOnRoster')
  })

  it('summarizes attendance against the roster', () => {
    const s = signInStatus(roster, [rec('E01'), rec('e03', { late: true }), rec('V99', { walkIn: true, late: true })])
    expect(s).toMatchObject({ present: 2, late: 1, walkIns: 1, expected: 3 })
    expect(s.absent.map((a) => a.id)).toEqual(['E02'])
    expect(s.rate).toBeCloseTo(2 / 3)
    expect(signInStatus([], []).rate).toBe(0)
  })

  it('一千人的名單：每個人、每一筆只看固定幾次', () => {
    const people = countReads(Array.from({ length: 1000 }, (_, i) => ({ id: `E${i}`, name: `${i}` })), 'id')
    const records = countReads(Array.from({ length: 800 }, (_, i) => rec(` e${i * 2} `, { late: i % 5 === 0 })), 'id')
    expect(signInStatus(people.rows, records.rows)).toMatchObject({ present: 500, late: 100, walkIns: 300, expected: 1000 })
    expect(people.reads()).toBeLessThan(5000)
    expect(records.reads()).toBeLessThan(4000)
  })
})
