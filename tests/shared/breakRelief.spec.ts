import { describe, expect, it } from 'vitest'
import {
  brAvailableRelievers,
  brOnBreak,
  brStationState,
  brTaken,
  checkBrOut,
  findBrPerson,
  nextBrId,
  type BrEntry,
  type BrPerson,
} from '@/components/library/shared/breakRelief'

const MIN = 60_000
const NOW = new Date(2026, 11, 18, 10, 0).getTime()
const people: BrPerson[] = [
  { id: 'A', name: '阿明', station: 'S1' },
  { id: 'B', name: '小華', station: 'S2' },
  { id: 'C', name: '大偉', station: 'S3' },
  { id: 'R1', name: '頂班一', canCover: ['S1', 'S2'] },
  { id: 'R2', name: '頂班二', canCover: ['S1'] },
]
let n = 0
const e = (kind: BrEntry['kind'], person: string, minsAgo: number, reliever?: string): BrEntry => ({ id: `x${++n}`, at: NOW - minsAgo * MIN, kind, person, ...(reliever ? { reliever } : {}) })

describe('breakRelief', () => {
  it('tracks breaks, completed breaks and station state', () => {
    const log = [e('out', 'A', 50, 'R1'), e('back', 'A', 20), e('out', 'B', 40, 'R1')]
    expect(brOnBreak(people, log)).toEqual([{ person: 'B', station: 'S2', reliever: 'R1', since: NOW - 40 * MIN }])
    expect([...brTaken(log)]).toEqual(['A'])
    expect(brStationState(people[0], people, log, NOW)).toBe('done')
    expect(brStationState(people[1], people, log, NOW)).toBe('overdue')
    expect(brStationState(people[1], people, log, NOW, 45)).toBe('onBreak')
    expect(brStationState(people[2], people, log, NOW)).toBe('working')
    expect(brOnBreak(people, log, NOW - 30 * MIN)).toEqual([])
    expect(findBrPerson(people, ' r1 ')?.name).toBe('頂班一')
  })

  it('suggests only free, qualified relievers without a station', () => {
    expect(brAvailableRelievers(people, [], 'S2').map((p) => p.id)).toEqual(['R1'])
    expect(brAvailableRelievers(people, [], 'S1').map((p) => p.id)).toEqual(['R1', 'R2'])
    expect(brAvailableRelievers(people, [e('out', 'C', 5, 'R1')], 'S1').map((p) => p.id)).toEqual(['R2'])
    expect(brAvailableRelievers(people, [], 'S3')).toEqual([])
  })

  it('checks before sending someone on break', () => {
    const log = [e('out', 'B', 10, 'R1'), e('out', 'C', 60, 'R2'), e('back', 'C', 30)]
    expect(checkBrOut(people, log, 'Z', undefined)).toBe('unknownPerson')
    expect(checkBrOut(people, log, 'R2', undefined)).toBe('noStation')
    expect(checkBrOut(people, log, 'B', undefined)).toBe('onBreak')
    expect(checkBrOut(people, log, 'C', undefined)).toBe('hadBreak')
    expect(checkBrOut(people, [], 'C', undefined)).toBe('noReliever')
    expect(checkBrOut(people, log, 'A', 'R1')).toBe('relieverBusy')
    expect(checkBrOut(people, log, 'A', 'B')).toBe('relieverBusy')
    expect(checkBrOut(people, [], 'A', 'C')).toBe('relieverNotQualified')
    expect(checkBrOut(people, [], 'B', 'R2')).toBe('relieverNotQualified')
    expect(checkBrOut(people, log, 'A', 'R2')).toBeNull()
    expect(nextBrId([], NOW)).toBe('BR-261218-001')
    expect(nextBrId([{ id: 'BR-261218-004' } as BrEntry], NOW)).toBe('BR-261218-005')
  })
})
