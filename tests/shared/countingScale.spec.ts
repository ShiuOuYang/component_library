import { describe, expect, it } from 'vitest'
import { countPieces, enhanceUnitWeight, sampleQuality, unitWeightFromSample } from '@/components/library/shared/countingScale'

describe('countingScale', () => {
  it('counts pieces from weight', () => {
    expect(countPieces(1.25, 0.0125)).toEqual({ count: 100, raw: 100, offset: 0 })
    const c = countPieces(1.256, 0.0125)!
    expect(c.count).toBe(100)
    expect(c.offset).toBeCloseTo(0.48)
    expect(countPieces(-0.01, 0.0125)?.count).toBe(0)
    expect(countPieces(1, 0)).toBeNull()
    expect(countPieces(1, null)).toBeNull()
    expect(countPieces(Number.NaN, 1)).toBeNull()
  })

  it('computes piece weight from a sample', () => {
    expect(unitWeightFromSample(0.125, 10)).toBeCloseTo(0.0125)
    expect(unitWeightFromSample(0, 10)).toBeNull()
    expect(unitWeightFromSample(0.1, 0)).toBeNull()
  })

  it('rates sample quality against the scale resolution', () => {
    expect(sampleQuality(1.2, 0.001)).toBe('good')
    expect(sampleQuality(0.2, 0.001)).toBe('fair')
    expect(sampleQuality(0.05, 0.001)).toBe('poor')
    expect(sampleQuality(0.05, 0)).toBe('good')
  })

  it('enhances piece weight within the allowed range', () => {
    // 10 個取樣算出 0.0126，實際 0.0125：放 18 個時重算
    const next = enhanceUnitWeight(0.225, 0.0126, 10)
    expect(next?.basis).toBe(18)
    expect(next?.unitWeight).toBeCloseTo(0.0125)
    expect(enhanceUnitWeight(0.125, 0.0125, 10)).toBeNull() // 沒有比樣品多
    expect(enhanceUnitWeight(0.5, 0.0125, 10)).toBeNull() // 超過 2 倍
    expect(enhanceUnitWeight(0.5, 0.0125, 10, { maxFactor: 5 })?.basis).toBe(40)
    expect(enhanceUnitWeight(0.19375, 0.0125, 10)).toBeNull() // 15.5 個，離整數太遠
  })
})
