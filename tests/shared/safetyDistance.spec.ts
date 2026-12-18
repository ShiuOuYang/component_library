import { describe, expect, it } from 'vitest'
import { checkSdInput, nextSdId, safetyDistance, sdIssues, sdMaxStopMs, type SdInput } from '@/components/library/shared/safetyDistance'

const base: SdInput = { approach: 'normal', lightCurtainMs: 15, stopMs: 200, resolution: 14 }

describe('safetyDistance', () => {
  it('解析度 14 mm 時 C = 0，K = 2000', () => {
    expect(safetyDistance(base)).toEqual({ totalMs: 215, k: 2000, c: 0, distance: 430 })
  })
  it('超過 500 mm 時改用 K = 1600，不小於 500', () => {
    const r = safetyDistance({ ...base, resolution: 30 })
    // 2000 × 0.215 + 128 = 558 → 1600 × 0.215 + 128 = 472 → 500
    expect(r).toMatchObject({ k: 1600, c: 128, distance: 500, clamped: 'min500' })
    expect(safetyDistance({ ...base, stopMs: 400, resolution: 30 })).toMatchObject({ k: 1600, distance: 792 })
  })
  it('太近時取 100 mm 下限', () => {
    expect(safetyDistance({ ...base, lightCurtainMs: 10, stopMs: 20 })).toMatchObject({ distance: 100, clamped: 'min100' })
  })
  it('解析度大於 40 mm 時 C = 850', () => {
    expect(safetyDistance({ ...base, resolution: 50 })).toMatchObject({ k: 1600, c: 850, distance: 1194 })
  })
  it('停止時間乘上餘裕係數', () => {
    expect(safetyDistance({ ...base, stopMs: 150, stopFactor: 1.2 })).toMatchObject({ totalMs: 195, distance: 390 })
  })
  it('水平進入：C = 1200 − 0.4H，不小於 850，最大解析度 H ÷ 15 + 50', () => {
    const p: SdInput = { approach: 'parallel', lightCurtainMs: 15, stopMs: 200, resolution: 60, height: 300 }
    const r = safetyDistance(p)
    expect(r).toMatchObject({ k: 1600, c: 1080, distance: 1424, maxResolution: 70 })
    expect(sdIssues(p, r)).toEqual([])
    expect(sdIssues({ ...p, resolution: 80 }, r)).toEqual(['resolutionTooCoarse'])
    expect(safetyDistance({ ...p, height: 1000 })).toMatchObject({ c: 850, clamped: 'min850' })
    expect(sdIssues({ ...p, height: 1200 }, safetyDistance({ ...p, height: 1200 }))).toContain('heightOutOfRange')
  })
  it('比對實際距離與可接受的最長停止時間', () => {
    const r = safetyDistance(base)
    expect(sdIssues(base, r, 400)).toEqual(['tooClose'])
    expect(sdIssues(base, r, 430)).toEqual([])
    // 超過 500 mm 後用 K = 1600：1600 × (0.015 + t) ≤ 600 → t ≤ 0.36
    expect(sdMaxStopMs(base, 600)).toBe(360)
    expect(sdMaxStopMs(base, 400)).toBe(185)
    expect(sdMaxStopMs(base, 50)).toBeNull()
  })
  it('輸入檢查', () => {
    expect(checkSdInput({ approach: 'normal' })).toBe('noTime')
    expect(checkSdInput({ approach: 'normal', lightCurtainMs: 0, stopMs: 0 })).toBe('noTime')
    expect(checkSdInput({ approach: 'normal', lightCurtainMs: 10, stopMs: 0 })).toBe('noResolution')
    expect(checkSdInput({ approach: 'parallel', lightCurtainMs: 10, stopMs: 0, resolution: 30 })).toBe('noHeight')
    expect(checkSdInput(base)).toBeNull()
    expect(nextSdId([], new Date(2026, 11, 18).getTime())).toBe('SD-261218-001')
  })
})
