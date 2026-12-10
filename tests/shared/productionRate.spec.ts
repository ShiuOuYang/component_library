import { describe, expect, it } from 'vitest'
import { estimateFinish, orderProgress, orderStatus, productionRate, pushRateSample } from '@/components/library/shared/productionRate'

const MIN = 60_000
const HOUR = 3600_000

describe('productionRate', () => {
  it('orderProgress 計算剩餘、比例與良率', () => {
    expect(orderProgress({ target: 100, good: 40, ng: 10 })).toEqual({ done: 50, remaining: 60, ratio: 0.4, yield: 0.8 })
    expect(orderProgress({ target: 0, good: 0 })).toEqual({ done: 0, remaining: 0, ratio: 0, yield: null })
    expect(orderProgress({ target: 10, good: 12 }).remaining).toBe(0)
  })

  it('productionRate 只看視窗內的取樣點', () => {
    const samples = [
      { at: 0, done: 0 },
      { at: 30 * MIN, done: 10 }, // 視窗外（前段慢）
      { at: 45 * MIN, done: 40 },
      { at: 60 * MIN, done: 70 },
    ]
    expect(productionRate(samples, 15 * MIN)).toBe(120)
    expect(productionRate(samples, 2 * HOUR)).toBe(70)
    expect(productionRate([{ at: 0, done: 0 }])).toBeNull()
    expect(productionRate([{ at: 0, done: 0 }, { at: 30_000, done: 5 }])).toBeNull()
  })

  it('estimateFinish 與 orderStatus', () => {
    expect(estimateFinish(60, 120, 0)).toBe(30 * MIN)
    expect(estimateFinish(0, null, 5)).toBe(5)
    expect(estimateFinish(10, 0, 0)).toBeNull()
    expect(orderStatus({ remaining: 0, rate: null, eta: null })).toBe('done')
    expect(orderStatus({ remaining: 5, rate: 10, eta: 2 * HOUR, dueAt: HOUR, now: 0 })).toBe('late')
    expect(orderStatus({ remaining: 5, rate: null, eta: null, dueAt: HOUR, now: 2 * HOUR })).toBe('late')
    expect(orderStatus({ remaining: 5, rate: null, eta: null })).toBe('unknown')
    expect(orderStatus({ remaining: 5, rate: 100, eta: HOUR, planRate: 120, now: 0 })).toBe('behind')
    expect(orderStatus({ remaining: 5, rate: 110, eta: HOUR, planRate: 120, now: 0 })).toBe('onTrack')
  })

  it('pushRateSample 數量不變不加點、變少重新開始、丟掉過舊的點', () => {
    let s = pushRateSample([], { at: 0, done: 0 })
    s = pushRateSample(s, { at: MIN, done: 0 })
    expect(s).toHaveLength(1)
    s = pushRateSample(s, { at: 2 * MIN, done: 5 })
    expect(s).toHaveLength(2)
    expect(pushRateSample(s, { at: 3 * MIN, done: 1 })).toEqual([{ at: 3 * MIN, done: 1 }])
    const old = [{ at: 0, done: 0 }, { at: HOUR, done: 10 }, { at: 2 * HOUR, done: 20 }]
    expect(pushRateSample(old, { at: 3 * HOUR, done: 30 }, 1.5 * HOUR).map((x) => x.done)).toEqual([20, 30])
  })
})
