import { describe, expect, it } from 'vitest'
import { crowAmsaa, crowExpected, growthSegments, instantMtbf, timeToMtbf, type CrowFit } from '@/components/library/charts/utils/reliabilityGrowth'

/** 區段 (a, b] 的對數概似（λ 已代入最大概似值） */
function logLik(ts: number[], a: number, b: number, beta: number) {
  const n = ts.length
  const L = (b ** beta - a ** beta) / beta
  return n * Math.log(n / L) + (beta - 1) * ts.reduce((s, t) => s + Math.log(t), 0) - n
}

describe('reliabilityGrowth utils', () => {
  it('第一段：定時截尾與定數截尾的閉式解', () => {
    const f = crowAmsaa([400, 100, 900], 1000)!
    const sum = Math.log(10) + Math.log(2.5) + Math.log(1000 / 900)
    expect(f.beta).toBeCloseTo(3 / sum, 10)
    expect(f.lambda).toBeCloseTo(3 / 1000 ** f.beta, 10)
    expect(f).toMatchObject({ start: 0, end: 1000, n: 3 })
    // 定數截尾：用最後一次故障當終點
    const g = crowAmsaa([100, 400, 900])!
    expect(g.beta).toBeCloseTo(3 / (Math.log(9) + Math.log(2.25)), 10)
    expect(crowExpected(g, 900)).toBeCloseTo(3, 10)
  })

  it('無法估計的情況', () => {
    expect(crowAmsaa([100])).toBeNull()
    expect(crowAmsaa([100, 200], 150)).toBeNull()
    expect(crowAmsaa([5, 5])).toBeNull()
    expect(crowAmsaa([NaN, 100, 200], 50)).toBeNull()
    expect(crowAmsaa([3000, 3000], 3000, 100)).toBeNull()
  })

  it('改善點之後：最大概似解（含 β 為負）', () => {
    const ts = [960, 1141, 1340, 1709, 1961, 2235, 2530, 2847]
    const f = crowAmsaa(ts, 3000, 900)!
    for (const d of [-0.01, 0.01]) expect(logLik(ts, 900, 3000, f.beta)).toBeGreaterThan(logLik(ts, 900, 3000, f.beta + d))
    expect(crowExpected(f, 3000)).toBeCloseTo(8, 8)
    expect(crowExpected(f, 900)).toBeCloseTo(0, 10)
    // 故障集中在起點後面：β < 0、λ < 0，但 λβ > 0
    const early = [110, 130, 160, 200]
    const g = crowAmsaa(early, 3000, 100)!
    expect(g.beta).toBeLessThan(0)
    expect(g.lambda).toBeLessThan(0)
    expect(crowExpected(g, 3000)).toBeCloseTo(4, 8)
    expect(instantMtbf(g)).toBeGreaterThan(0)
    for (const d of [-0.01, 0.01]) expect(logLik(early, 100, 3000, g.beta)).toBeGreaterThan(logLik(early, 100, 3000, g.beta + d))
    // 擠到超出可估計的範圍
    expect(crowAmsaa([101, 102, 103, 104], 3000, 100)).toBeNull()
  })

  it('瞬時 MTBF 與達到目標的時間', () => {
    const fit: CrowFit = { start: 0, end: 100, n: 2, beta: 0.5, lambda: 1 }
    expect(instantMtbf(fit)).toBeCloseTo(20, 10)
    expect(instantMtbf(fit, 400)).toBeCloseTo(40, 10)
    expect(timeToMtbf(fit, 20)).toBeCloseTo(100, 8)
    expect(timeToMtbf(fit, 40)).toBeCloseTo(400, 8)
    expect(timeToMtbf({ ...fit, beta: 1.2 }, 40)).toBeNull()
    expect(timeToMtbf(fit, 0)).toBeNull()
    // β 太接近 1：時間溢位
    expect(timeToMtbf({ ...fit, beta: 0.9985 }, 1e6)).toBeNull()
  })

  it('分段', () => {
    const segs = growthSegments([50, NaN, 0, 300, 120, 800, 600], [200, 200, -5, 900, 500], 1000)
    expect(segs.map((s) => [s.start, s.end, s.times.length, s.offset])).toEqual([
      [0, 200, 2, 0],
      [200, 500, 1, 2],
      [500, 900, 2, 3],
      [900, 1000, 0, 5],
    ])
    expect(segs[0].fit).not.toBeNull()
    expect(segs[1].fit).toBeNull()
    expect(segs[2].fit!.start).toBe(500)
    // 沒給終點：用最後一次故障；沒有故障也不會壞
    expect(growthSegments([10, 20, 30]).map((s) => s.end)).toEqual([30])
    expect(growthSegments([])).toEqual([{ start: 0, end: 0, times: [], offset: 0, fit: null }])
  })
})
