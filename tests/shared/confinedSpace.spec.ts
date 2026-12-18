import { describe, expect, it } from 'vitest'
import {
  checkCsAttendant,
  checkCsEntry,
  csAttendant,
  csGasFailures,
  csGasState,
  csInside,
  findCsPerson,
  nextCsEntryId,
  type CsEntry,
  type CsPerson,
  type CsSpace,
} from '@/components/library/shared/confinedSpace'

const MIN = 60_000
const NOW = new Date(2026, 11, 12, 10, 0).getTime()
const space: CsSpace = {
  id: 'T1',
  name: '儲槽 T-101',
  maxEntrants: 2,
  gasMinutes: 60,
  gases: [
    { id: 'O2', label: 'O2', unit: '%', min: 19.5, max: 23.5 },
    { id: 'LEL', label: 'LEL', unit: '%LEL', max: 10 },
  ],
}
const people: CsPerson[] = [
  { id: 'A1', name: '阿明', canAttend: true },
  { id: 'B1', name: '小華' },
  { id: 'C1', name: '大偉' },
  { id: 'D1', name: '新人', canEnter: false },
]
let n = 0
const e = (kind: CsEntry['kind'], minsAgo: number, extra: Partial<CsEntry> = {}): CsEntry => ({ id: `x${++n}`, at: NOW - minsAgo * MIN, kind, ...extra })
const ok = { O2: 20.9, LEL: 0 }

describe('confinedSpace', () => {
  it('tracks who is inside, the attendant and gas state', () => {
    const log = [e('attendant', 50, { person: 'A1' }), e('gas', 45, { values: ok }), e('in', 40, { person: 'B1' }), e('in', 30, { person: 'C1' }), e('out', 10, { person: 'B1' })]
    expect(csInside(log)).toEqual([{ person: 'C1', since: NOW - 30 * MIN }])
    expect(csAttendant(log)).toBe('A1')
    expect(csAttendant([...log, e('attendant', 5, { person: '' })])).toBeNull()
    expect(csGasState(space, log, NOW)).toBe('ok')
    expect(csGasState(space, log, NOW + 20 * MIN)).toBe('stale')
    expect(csGasState(space, [...log, e('gas', 1, { values: { O2: 18, LEL: 0 } })], NOW)).toBe('bad')
    expect(csGasState(space, [], NOW)).toBe('none')
    expect(csGasFailures(space.gases, { O2: 24 })).toEqual(['O2', 'LEL'])
    expect(findCsPerson(people, ' b1 ')?.name).toBe('小華')
  })

  it('checks entry in order: person, attendant, gas, capacity', () => {
    const base = [e('attendant', 50, { person: 'A1' }), e('gas', 45, { values: ok })]
    expect(checkCsEntry(space, people, base, 'Z9', NOW)).toBe('unknownPerson')
    expect(checkCsEntry(space, people, base, 'D1', NOW)).toBe('notQualified')
    expect(checkCsEntry(space, people, [], 'B1', NOW)).toBe('noAttendant')
    expect(checkCsEntry(space, people, base, 'A1', NOW)).toBe('isAttendant')
    expect(checkCsEntry(space, people, [base[0]], 'B1', NOW)).toBe('noGas')
    expect(checkCsEntry(space, people, base, 'B1', NOW + 30 * MIN)).toBe('gasStale')
    expect(checkCsEntry(space, people, [...base, e('gas', 1, { values: { O2: 20.9, LEL: 12 } })], 'B1', NOW)).toBe('gasBad')
    const two = [...base, e('in', 20, { person: 'B1' }), e('in', 10, { person: 'C1' })]
    expect(checkCsEntry(space, people, two, 'B1', NOW)).toBe('alreadyInside')
    expect(checkCsEntry(space, people, [...two, e('out', 5, { person: 'C1' })], 'C1', NOW)).toBeNull()
    expect(checkCsEntry(space, [...people, { id: 'E1', name: '小李' }], two, 'E1', NOW)).toBe('full')
  })

  it('guards attendant changes and numbers entries', () => {
    const inside = [e('attendant', 50, { person: 'A1' }), e('in', 10, { person: 'B1' })]
    expect(checkCsAttendant(people, inside, null)).toBe('peopleInside')
    expect(checkCsAttendant(people, [], null)).toBeNull()
    expect(checkCsAttendant(people, inside, 'C1')).toBe('notAttendant')
    expect(checkCsAttendant(people, inside, 'Q')).toBe('unknownPerson')
    expect(checkCsAttendant(people.map((p) => (p.id === 'B1' ? { ...p, canAttend: true } : p)), inside, 'B1')).toBe('alreadyInside')
    expect(nextCsEntryId([], NOW)).toBe('CSE-261212-001')
    expect(nextCsEntryId([{ id: 'CSE-261212-009', at: 0, kind: 'gas' }], NOW)).toBe('CSE-261212-010')
  })
})
