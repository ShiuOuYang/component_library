import { describe, expect, it } from 'vitest'
import {
  envDeviation,
  envLevel,
  envTrend,
  formatEnvValue,
  pushEnvReading,
  summarizeEnv,
  valueLevel,
  type EnvSensor,
} from '@/components/library/shared/envMonitor'

const room: EnvSensor = { id: 't1', label: 'Room', unit: '°C', value: 22, updatedAt: 1000, min: 18, max: 26, warnMin: 19, warnMax: 25 }

describe('envMonitor', () => {
  it('classifies values against limits, warning band and staleness', () => {
    expect(valueLevel(room, 22)).toBe('ok')
    expect(valueLevel(room, 25.5)).toBe('warn')
    expect(valueLevel(room, 18.5)).toBe('warn')
    expect(valueLevel(room, 26.1)).toBe('alarm')
    expect(valueLevel(room, 17)).toBe('alarm')
    expect(valueLevel(room, null)).toBe('nodata')
    expect(valueLevel(room, Number.NaN)).toBe('nodata')
    // 邊界值本身仍在範圍內
    expect(valueLevel(room, 26)).toBe('warn')
    expect(valueLevel({ max: 60 }, 60)).toBe('ok')

    expect(envLevel(room, 2000, 5000)).toBe('ok')
    expect(envLevel(room, 7000, 5000)).toBe('stale')
    expect(envLevel(room, 7000, 0)).toBe('ok')
    expect(envLevel({ ...room, updatedAt: null }, 99_999, 5000)).toBe('ok')
    expect(envLevel({ ...room, value: null }, 7000, 5000)).toBe('nodata')
    expect(envLevel({ ...room, value: 30 }, 7000, 5000)).toBe('stale')

    const s = summarizeEnv([room, { ...room, id: 'b', value: 30 }, { ...room, id: 'c', value: null }, { ...room, id: 'd', updatedAt: 0 }], 4000, 3000)
    expect(s).toEqual({ ok: 1, warn: 0, alarm: 1, stale: 1, nodata: 1 })
  })

  it('measures deviation and formats values', () => {
    expect(envDeviation({ ...room, value: 27.5 })).toBeCloseTo(1.5)
    expect(envDeviation({ ...room, value: 16 })).toBe(-2)
    expect(envDeviation(room)).toBe(0)
    expect(envDeviation({ ...room, value: null })).toBe(0)
    expect(formatEnvValue(22.345)).toBe('22.3')
    expect(formatEnvValue(45, 0)).toBe('45')
    expect(formatEnvValue(null)).toBe('--')
  })

  it('builds trend geometry that always includes the limits, and keeps history bounded', () => {
    const g = envTrend({ ...room, history: [22, 23, 24] }, 100, 40)
    expect(g.points.split(' ')).toHaveLength(3)
    expect(g.band).not.toBeNull()
    // 讀值都在上下限之內，所以每一點都落在帶狀區裡
    for (const d of g.dots) {
      expect(d.y).toBeGreaterThanOrEqual(g.band!.y)
      expect(d.y).toBeLessThanOrEqual(g.band!.y + g.band!.height)
    }
    const out = envTrend({ ...room, history: [22, 30] }, 100, 40)
    expect(out.dots[1].level).toBe('alarm')
    expect(out.dots[1].y).toBeLessThan(out.band!.y)
    expect(envTrend({ ...room, history: [22] }, 100, 40).points).toBe('')
    expect(envTrend({ id: 'x', label: 'x', value: 1 }, 100, 40)).toEqual({ points: '', band: null, dots: [] })

    let s: EnvSensor = { ...room, history: [] }
    for (let i = 0; i < 5; i++) s = pushEnvReading(s, 20 + i, 100 * i, 3)
    expect(s.history).toEqual([22, 23, 24])
    expect(s.value).toBe(24)
    expect(s.updatedAt).toBe(400)
    expect(room.history).toBeUndefined()
  })
})
