import { describe, expect, it } from 'vitest'
import { formatStopwatch, lapStats } from '@/components/library/shared/stopwatch'

describe('formatStopwatch', () => {
  it('formats minutes, seconds and tenths by default (floored)', () => {
    expect(formatStopwatch(0)).toBe('0:00.0')
    expect(formatStopwatch(12_499)).toBe('0:12.4')
    expect(formatStopwatch(59_999)).toBe('0:59.9')
    expect(formatStopwatch(723_000)).toBe('12:03.0')
  })
  it('adds hours only when needed', () => {
    expect(formatStopwatch(3_723_000)).toBe('1:02:03.0')
  })
  it('honours precision 0–3 and clamps out-of-range values', () => {
    expect(formatStopwatch(3_456, 0)).toBe('0:03')
    expect(formatStopwatch(3_456, 2)).toBe('0:03.45')
    expect(formatStopwatch(3_456, 3)).toBe('0:03.456')
    expect(formatStopwatch(3_456, 9)).toBe('0:03.456')
    expect(formatStopwatch(3_456, -1)).toBe('0:03')
  })
  it('treats negative and non-finite input as zero', () => {
    expect(formatStopwatch(-5)).toBe('0:00.0')
    expect(formatStopwatch(Number.NaN)).toBe('0:00.0')
  })
})

describe('lapStats', () => {
  it('returns zeros for no laps', () => {
    expect(lapStats([])).toEqual({ count: 0, total: 0, mean: 0, stdDev: 0, min: 0, max: 0, overTarget: 0 })
  })
  it('uses the sample standard deviation', () => {
    const s = lapStats([2000, 4000, 4000, 4000, 5000, 5000, 7000, 9000])
    expect(s.count).toBe(8)
    expect(s.total).toBe(40_000)
    expect(s.mean).toBe(5000)
    expect(s.stdDev).toBeCloseTo(2138.09, 1)
    expect(s.min).toBe(2000)
    expect(s.max).toBe(9000)
  })
  it('has zero deviation for a single lap', () => {
    expect(lapStats([3000]).stdDev).toBe(0)
  })
  it('counts laps strictly over the target', () => {
    expect(lapStats([3900, 4000, 4100, 5000], 4000).overTarget).toBe(2)
    expect(lapStats([3900, 5000]).overTarget).toBe(0)
    expect(lapStats([3900, 5000], 0).overTarget).toBe(0)
  })
})
