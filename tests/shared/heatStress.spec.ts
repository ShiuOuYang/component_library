import { describe, expect, it } from 'vitest'
import { checkHeatReading, heatRegime, latestHeatByArea, nextHeatId, wbgt, type HeatReading } from '@/components/library/shared/heatStress'

const r = (over: Partial<HeatReading>): HeatReading => ({ id: 'x', at: 0, area: 'A', workload: 'light', dry: 30, wet: 25, globe: 35, sun: false, wbgt: 28, level: 'ok', workMinutes: 60, ...over })

describe('heatStress', () => {
  it('computes WBGT indoors and in the sun', () => {
    expect(wbgt({ wet: 25, globe: 35 })).toBe(28)
    expect(wbgt({ dry: 33, wet: 26, globe: 45, sun: true })).toBe(30.5)
    expect(wbgt({ wet: 25, globe: 35, sun: true })).toBeNull()
    expect(wbgt({ wet: null, globe: 35 })).toBeNull()
  })

  it('looks up the work-rest regime by workload', () => {
    expect(heatRegime(28, 'moderate')).toEqual({ level: 'ok', workMinutes: 60, restMinutes: 0 })
    expect(heatRegime(28.1, 'moderate')).toEqual({ level: 'regime', workMinutes: 45, restMinutes: 15 })
    expect(heatRegime(30, 'heavy')).toEqual({ level: 'regime', workMinutes: 30, restMinutes: 30 })
    expect(heatRegime(32.2, 'heavy')).toEqual({ level: 'stop', workMinutes: 0, restMinutes: 60 })
    expect(heatRegime(32.2, 'light')).toEqual({ level: 'regime', workMinutes: 30, restMinutes: 30 })
    expect(heatRegime(29, 'light', [{ work: 100, limits: { light: 28, moderate: 26, heavy: 25 } }])).toEqual({ level: 'stop', workMinutes: 0, restMinutes: 60 })
  })

  it('checks inputs, keeps the latest per area and numbers readings', () => {
    expect(checkHeatReading('', { dry: 30, wet: 25, globe: 35 })).toBe('noArea')
    expect(checkHeatReading('A', { dry: 30, wet: 25 })).toBe('noValue')
    expect(checkHeatReading('A', { dry: 30, wet: 31, globe: 35 })).toBe('wetAboveDry')
    expect(checkHeatReading('A', { dry: 30, wet: 25, globe: 35 })).toBeNull()
    expect(latestHeatByArea([r({ id: '1', at: 1 }), r({ id: '2', area: 'B', at: 5 }), r({ id: '3', at: 9 })]).map((x) => x.id)).toEqual(['3', '2'])
    const at = new Date(2026, 6, 3, 14, 0).getTime()
    expect(nextHeatId([], at)).toBe('HS-260703-001')
    expect(nextHeatId([r({ id: 'HS-260703-009' })], at)).toBe('HS-260703-010')
  })
})
