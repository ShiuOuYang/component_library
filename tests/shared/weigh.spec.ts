import { describe, expect, it } from 'vitest'
import { isStableSeries, netWeight, pushWeightSample, roundWeight } from '@/components/library/shared/weigh'

describe('weigh', () => {
  it('isStableSeries：整段視窗都看過，且變動在 delta 內', () => {
    const s = [
      { at: 0, value: 1.0 },
      { at: 200, value: 1.001 },
      { at: 500, value: 1.0 },
      { at: 900, value: 1.002 },
    ]
    expect(isStableSeries(s, { windowMs: 800, delta: 0.002 })).toBe(true)
    expect(isStableSeries(s, { windowMs: 800, delta: 0.001 })).toBe(false)
    // 視窗前沒有讀值：還不能判定
    expect(isStableSeries(s, { windowMs: 1000, delta: 1 })).toBe(false)
    // 讀值停住，時間往前走：只剩最後一筆 → 穩定
    expect(isStableSeries(s, { windowMs: 800, delta: 0, now: 2000 })).toBe(true)
    expect(isStableSeries([], {})).toBe(false)
  })

  it('pushWeightSample 丟掉太舊的，但留一筆在保留時間之前', () => {
    let s = [{ at: 0, value: 1 }]
    s = pushWeightSample(s, { at: 1000, value: 2 }, 3000)
    s = pushWeightSample(s, { at: 4500, value: 3 }, 3000)
    expect(s.map((x) => x.at)).toEqual([1000, 4500])
    s = pushWeightSample(s, { at: 9000, value: 4 }, 3000)
    expect(s.map((x) => x.at)).toEqual([4500, 9000])
  })

  it('roundWeight / netWeight 避免浮點誤差', () => {
    expect(roundWeight(0.1 + 0.2, 3)).toBe(0.3)
    expect(roundWeight(1.0005, 3)).toBe(1.001)
    expect(roundWeight(-0.0001, 3)).toBe(0)
    expect(netWeight(0.58, 0.08, 3)).toBe(0.5)
    expect(netWeight(1.2345, 0, 2)).toBe(1.23)
  })
})
