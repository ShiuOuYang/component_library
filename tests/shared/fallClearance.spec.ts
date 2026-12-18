import { describe, expect, it } from 'vitest'
import { checkFallInput, fallClearance, fallIssues, nextFallId, type FallInput } from '@/components/library/shared/fallClearance'

const base: FallInput = { device: 'lanyard', anchorHeight: 1.5, lanyard: 1.8 }

describe('fallClearance', () => {
  it('掛點與 D 環同高時自由落下等於繫索長度', () => {
    expect(fallClearance(base)).toEqual({ freeFall: 1.8, deceleration: 1.07, stretch: 0.3, margin: 1, swing: 0, required: 4.17 })
  })
  it('掛點越高自由落下越短', () => {
    expect(fallClearance({ ...base, anchorHeight: 2.5 })).toMatchObject({ freeFall: 0.8, required: 3.17 })
    expect(fallClearance({ ...base, anchorHeight: 4 })).toMatchObject({ freeFall: 0, required: 2.37 })
  })
  it('掛點在腳下時自由落下過長', () => {
    const r = fallClearance({ ...base, anchorHeight: 0 })
    expect(r.freeFall).toBe(3.3)
    expect(fallIssues({ ...base, anchorHeight: 0 }, r)).toEqual(['freeFallOver', 'anchorBelowDRing'])
  })
  it('自動捲揚式使用鎖止距離', () => {
    const p: FallInput = { device: 'srl', anchorHeight: 3 }
    expect(fallClearance(p)).toMatchObject({ freeFall: 0.6, deceleration: 0.6, required: 2.5 })
    expect(fallClearance({ ...p, anchorHeight: 1 })).toMatchObject({ freeFall: 1.1 })
  })
  it('水平偏移加上擺盪下降', () => {
    // R = √(1.5² + 2²) = 2.5，下降 = 2.5 − √(2.5² − 2²) = 1
    const p: FallInput = { device: 'srl', anchorHeight: 3, offset: 2 }
    const r = fallClearance(p)
    expect(r.swing).toBe(1)
    expect(r.required).toBe(3.5)
    expect(fallIssues(p, r, 4)).toEqual(['swing'])
    expect(fallIssues(p, r, 3)).toEqual(['insufficient', 'swing'])
  })
  it('輸入檢查', () => {
    expect(checkFallInput({ device: 'lanyard' })).toBe('noAnchor')
    expect(checkFallInput({ device: 'lanyard', anchorHeight: 2 })).toBe('noLanyard')
    expect(checkFallInput({ device: 'srl', anchorHeight: 2 })).toBeNull()
    expect(checkFallInput({ device: 'srl', anchorHeight: 2 }, null)).toBe('noAvailable')
    expect(nextFallId([], new Date(2026, 11, 18).getTime())).toBe('FC-261218-001')
  })
})
