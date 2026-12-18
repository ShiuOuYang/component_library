import { describe, expect, it } from 'vitest'
import { checkStackInput, mckeeBct, nextStackId, stackFactors, stackStrength, type StackInput } from '@/components/library/shared/stackStrength'

const base: StackInput = { length: 400, width: 300, caliper: 4, ect: 7, weight: 12, layers: 5, safety: 1.5 }

describe('stackStrength', () => {
  it('McKee 抗壓強度', () => {
    // 5.87 × 7 × √(4 × 1400) = 3074.9
    expect(Math.round(mckeeBct(7, 4, 400, 300))).toBe(3075)
  })
  it('環境係數依門檻取值', () => {
    expect(stackFactors({})).toEqual({ days: 1, humidity: 1, pattern: 1, overhang: 1 })
    expect(stackFactors({ days: 10, humidity: 55, pattern: 'interlock', overhang: true })).toEqual({ days: 0.65, humidity: 0.9, pattern: 0.6, overhang: 0.75 })
    expect(stackFactors({ days: 11, humidity: 95 })).toMatchObject({ days: 0.6, humidity: 0.6 })
    expect(stackFactors({ days: 200 }).days).toBe(0.5)
  })
  it('理想條件下可堆 18 層', () => {
    const r = stackStrength(base)
    expect(r).toMatchObject({ bct: 3075, effective: 3075, load: 471, maxLayers: 18, pass: true })
    expect(r.ratio).toBeCloseTo(6.53, 2)
  })
  it('惡劣條件下只能堆 4 層', () => {
    const r = stackStrength({ ...base, days: 30, humidity: 80, pattern: 'interlock', overhang: true })
    expect(r).toMatchObject({ effective: 581, maxLayers: 4, pass: false })
    expect(r.ratio).toBeCloseTo(1.23, 2)
  })
  it('實測值優先、一層時不承重', () => {
    const r = stackStrength({ ...base, measuredBct: 2000, layers: 1 })
    expect(r).toMatchObject({ bct: 2000, load: 0, ratio: Infinity, pass: true })
  })
  it('輸入檢查與編號', () => {
    expect(checkStackInput({ weight: 1, layers: 1 })).toBe('noBox')
    expect(checkStackInput({ length: 1, width: 1, weight: 1, layers: 1 })).toBe('noBoard')
    expect(checkStackInput({ measuredBct: 1000, layers: 1 })).toBe('noWeight')
    expect(checkStackInput({ measuredBct: 1000, weight: 1 })).toBe('noLayers')
    expect(checkStackInput(base)).toBeNull()
    expect(nextStackId([], new Date(2026, 11, 18).getTime())).toBe('SS-261218-001')
  })
})
