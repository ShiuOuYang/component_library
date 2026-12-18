import { describe, expect, it } from 'vitest'
import { checkColdEnter, coldInside, coldRisk, coldSchedule, coldWarmupLeft, nextColdId, windChill, type ColdEntry } from '@/components/library/shared/coldStress'

const T0 = new Date(2026, 11, 18, 8, 0).getTime()
const M = 60_000

describe('coldStress', () => {
  it('computes wind chill and frostbite risk', () => {
    expect(windChill(-25, 10)).toBe(-33.2)
    expect(windChill(-25, 3)).toBe(-25)
    expect(windChill(15, 30)).toBe(15)
    expect([-5, -20, -33, -45, -50, -60].map(coldRisk)).toEqual(['low', 'moderate', 'high', 'veryHigh', 'severe', 'extreme'])
  })

  it('looks up the work and warm-up schedule', () => {
    expect(coldSchedule(-20, 30)).toEqual({ step: -1, maxWork: null, breaks: 1, cease: false })
    expect(coldSchedule(-27, 8)).toMatchObject({ maxWork: null, breaks: 1 })
    expect(coldSchedule(-27, 16)).toEqual({ step: 0, maxWork: 75, breaks: 2, cease: false })
    expect(coldSchedule(-30, 16)).toMatchObject({ maxWork: 55, breaks: 3 })
    expect(coldSchedule(-25.5, 24)).toMatchObject({ maxWork: 55, breaks: 3 })
    expect(coldSchedule(-36, 8)).toMatchObject({ maxWork: 40, breaks: 4 })
    expect(coldSchedule(-38, 16)).toEqual({ step: 5, maxWork: null, breaks: 0, cease: true })
    expect(coldSchedule(-45, 0).cease).toBe(true)
  })

  it('tracks who is inside, warm-up time and entry checks', () => {
    const entries: ColdEntry[] = [
      { id: '1', person: 'A', at: T0, out: T0 + 40 * M, maxWork: 55 },
      { id: '2', person: 'B', at: T0 + 10 * M, maxWork: 55 },
    ]
    const s = coldSchedule(-30, 16)
    expect(coldInside(entries).map((e) => e.person)).toEqual(['B'])
    expect(coldWarmupLeft(entries, 'A', T0 + 45 * M)).toBe(5 * M)
    expect(coldWarmupLeft(entries, 'C', T0)).toBe(0)
    expect(checkColdEnter(entries, ' ', T0, s)).toBe('noPerson')
    expect(checkColdEnter(entries, 'B', T0 + 20 * M, s)).toBe('inside')
    expect(checkColdEnter(entries, 'A', T0 + 45 * M, s)).toBe('warmingUp')
    expect(checkColdEnter(entries, 'A', T0 + 50 * M, s)).toBeNull()
    expect(checkColdEnter(entries, 'C', T0, coldSchedule(-45, 0))).toBe('cease')
    expect(nextColdId([], T0)).toBe('CW-261218-001')
    expect(nextColdId([{ ...entries[0], id: 'CW-261218-005' }], T0)).toBe('CW-261218-006')
  })
})
