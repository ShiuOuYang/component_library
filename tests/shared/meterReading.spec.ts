import { describe, expect, it } from 'vitest'
import {
  checkMeterReading,
  findMeter,
  meterProgress,
  meterUsage,
  meterUsageTotals,
  type Meter,
  type MeterReadingEntry,
} from '@/components/library/shared/meterReading'

const meters: Meter[] = [
  { id: 'E-01', name: '一廠總電錶', unit: 'kWh', last: 1200, multiplier: 40, maxUsage: 8000 },
  { id: 'W-01', name: '自來水', unit: 'm³', last: 99_980, rollover: 99_999 },
  { id: 'G-01', name: '天然氣', unit: 'm³' },
]
const entry = (meter: string, value: number, usage: number, high = false): MeterReadingEntry => ({ meter, at: 0, value, usage, ...(high ? { high } : {}) })

describe('meterReading', () => {
  it('works out usage with multiplier, rollover and limits', () => {
    expect(findMeter(meters, ' w-01 ')?.name).toBe('自來水')
    expect(meterUsage(meters[0], 1350)).toEqual({ kind: 'ok', usage: 6000, rolled: false })
    expect(meterUsage(meters[0], 1450)).toEqual({ kind: 'high', usage: 10000, rolled: false })
    expect(meterUsage(meters[0], 1100).kind).toBe('backward')
    expect(meterUsage(meters[1], 15)).toEqual({ kind: 'rolled', usage: 35, rolled: true })
    expect(meterUsage(meters[1], 120_000).kind).toBe('ok')
    expect(meterUsage(meters[2], 50)).toEqual({ kind: 'first', usage: 0, rolled: false })
  })

  it('checks a reading before it is recorded', () => {
    const readings = [entry('E-01', 1300, 4000)]
    expect(checkMeterReading(meters, readings, 'X')).toBe('unknown')
    expect(checkMeterReading(meters, readings, 'e-01')).toBe('duplicate')
    expect(checkMeterReading(meters, readings, 'W-01')).toBeNull()
    expect(checkMeterReading(meters, readings, 'W-01', null)).toBe('noValue')
    expect(checkMeterReading(meters, readings, 'W-01', -1)).toBe('noValue')
    expect(checkMeterReading(meters, readings, 'G-01', 3)).toBeNull()
    expect(checkMeterReading([{ id: 'A', name: 'A', last: 10 }], [], 'A', 9)).toBe('backward')
  })

  it('tracks progress and totals per unit', () => {
    const readings = [entry('E-01', 1450, 10000, true), entry('W-01', 15, 35), entry('G-01', 20, 0)]
    expect(meterProgress(meters, readings.slice(0, 1))).toMatchObject({ done: 1, total: 3, high: 1, complete: false })
    expect(meterProgress(meters, readings.slice(0, 1)).pending.map((m) => m.id)).toEqual(['W-01', 'G-01'])
    expect(meterProgress(meters, readings).complete).toBe(true)
    expect(meterProgress([], []).complete).toBe(false)
    expect(meterUsageTotals(meters, readings)).toEqual({ kWh: 10000, 'm³': 35 })
  })
})
