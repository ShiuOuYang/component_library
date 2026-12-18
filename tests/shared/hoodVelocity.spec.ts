import { describe, expect, it } from 'vitest'
import { checkHoodRecord, HOOD_REQUIRED, hoodLowPoints, hoodPass, hoodStats, nextHoodId } from '@/components/library/shared/hoodVelocity'

describe('hoodVelocity', () => {
  it('統計平均、最低、最高與排氣量', () => {
    expect(hoodStats([0.5, 0.6, 0.4, 0.7], 1.2, 0.6)).toEqual({ n: 4, avg: 0.55, min: 0.4, max: 0.7, flow: 23.8 })
    expect(hoodStats([0.5], null, 0.6)?.flow).toBeNull()
    expect(hoodStats([0.5, null])).toBeNull()
    expect(hoodStats([0.5, -1])).toBeNull()
    expect(hoodStats([])).toBeNull()
  })
  it('以最低風速判定', () => {
    const s = hoodStats([0.5, 0.6, 0.4, 0.7]) as NonNullable<ReturnType<typeof hoodStats>>
    expect(hoodPass(s, 0.4)).toBe(true)
    expect(hoodPass(s, 0.5)).toBe(false)
    expect(hoodLowPoints([0.5, null, 0.3, 0.45], 0.5)).toEqual([2, 3])
  })
  it('預設控制風速', () => {
    expect(HOOD_REQUIRED.organic).toEqual({ enclosing: 0.4, side: 0.5, down: 0.5, up: 1 })
    expect(HOOD_REQUIRED.specificGas.enclosing).toBe(0.5)
    expect(HOOD_REQUIRED.particulate.side).toBe(1)
  })
  it('記錄前檢查與編號', () => {
    expect(checkHoodRecord(' ', [1])).toBe('noHood')
    expect(checkHoodRecord('H1', [1, null])).toBe('incomplete')
    expect(checkHoodRecord('H1', [1])).toBeNull()
    expect(nextHoodId([], new Date(2026, 11, 18).getTime())).toBe('HV-261218-001')
  })
})
