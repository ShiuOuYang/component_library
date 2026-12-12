import { describe, expect, it } from 'vitest'
import { checkNoiseSegment, nextNoiseId, noiseAllowedHours, noiseDose, noiseMinutesLeft, type NoiseRecord } from '@/components/library/shared/noiseDose'

describe('noiseDose', () => {
  it('halves the allowed time every 5 dB', () => {
    expect(noiseAllowedHours(90)).toBe(8)
    expect(noiseAllowedHours(95)).toBe(4)
    expect(noiseAllowedHours(85)).toBe(16)
    expect(noiseAllowedHours(93, { exchange: 3 })).toBe(4)
  })

  it('sums dose, TWA and level', () => {
    const r = noiseDose([
      { level: 95, minutes: 120 },
      { level: 90, minutes: 240 },
      { level: 75, minutes: 120 },
    ])
    expect(r.dose).toBeCloseTo(1)
    expect(r.pct).toBe(100)
    expect(r.twa).toBe(90)
    expect(r.level).toBe('action')
    expect(r.segments.map((d) => Math.round(d * 100))).toEqual([50, 50, 0])
    expect(r.totalMinutes).toBe(480)
    expect(noiseDose([{ level: 85, minutes: 480 }])).toMatchObject({ pct: 50, twa: 85, level: 'action' })
    expect(noiseDose([{ level: 80, minutes: 480 }]).level).toBe('ok')
    expect(noiseDose([{ level: 100, minutes: 240 }])).toMatchObject({ pct: 200, twa: 95, level: 'over' })
    expect(noiseDose([{ level: 118, minutes: 1 }]).level).toBe('ceiling')
    expect(noiseDose([])).toMatchObject({ dose: 0, twa: null, level: 'ok' })
  })

  it('computes time left, checks segments and numbers records', () => {
    expect(noiseMinutesLeft(95, 0.5)).toBe(120)
    expect(noiseMinutesLeft(95, 1.2)).toBe(0)
    expect(noiseMinutesLeft(70, 0.9)).toBe(Infinity)
    expect(noiseMinutesLeft(120, 0)).toBe(0)
    expect(checkNoiseSegment({ level: null, minutes: 10 })).toBe('noLevel')
    expect(checkNoiseSegment({ level: 90, minutes: 0 })).toBe('noMinutes')
    expect(checkNoiseSegment({ level: 90, minutes: 10 })).toBeNull()
    const at = new Date(2026, 11, 12, 8, 0).getTime()
    const rec = { id: 'ND-261212-007' } as NoiseRecord
    expect(nextNoiseId([], at)).toBe('ND-261212-001')
    expect(nextNoiseId([rec], at)).toBe('ND-261212-008')
  })
})
