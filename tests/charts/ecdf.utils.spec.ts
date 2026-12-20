import { describe, expect, it } from 'vitest'
import { dkwEpsilon, ecdfAt, ecdfGroups, ecdfQuantile, ecdfSteps, kolmogorovQ, ksTwoSample } from '@/components/library/charts/utils/ecdf'

describe('ecdf utils', () => {
  it('分組、排序、略過非數字；組的順序', () => {
    const gs = ecdfGroups(
      [
        { g: 'B', v: 3 },
        { g: 'A', v: '2' },
        { g: 'B', v: 1 },
        { g: 'A', v: 'x' },
        { g: 'C', v: 5 },
        null as unknown as Record<string, unknown>,
      ],
      { valueField: 'v', groupField: 'g', groups: ['C', 'Z'] }
    )
    expect(gs.map((g) => g.key)).toEqual(['C', 'B', 'A'])
    expect(gs[1].values).toEqual([1, 3])
    expect(gs[2]).toMatchObject({ n: 1, values: [2] })
    expect(ecdfGroups([{ v: 1 }, { v: 2 }], { valueField: 'v' })).toHaveLength(1)
  })

  it('F(x)、分位數、階梯轉折點', () => {
    const v = [1, 2, 2, 3]
    expect(ecdfAt(v, 0.5)).toBe(0)
    expect(ecdfAt(v, 2)).toBe(0.75)
    expect(ecdfAt(v, 9)).toBe(1)
    expect(ecdfAt([], 1)).toBe(0)
    expect(ecdfQuantile([1, 2, 3, 4], 0.25)).toBe(1)
    expect(ecdfQuantile([1, 2, 3, 4], 0.26)).toBe(2)
    expect(ecdfQuantile([1, 2, 3, 4], 0.5)).toBe(2)
    expect(ecdfQuantile([1, 2, 3, 4], 1)).toBe(4)
    expect(ecdfQuantile([], 0.5)).toBeNaN()
    expect(ecdfSteps(v)).toEqual([
      [1, 0.25],
      [2, 0.75],
      [3, 1],
    ])
    expect(ecdfSteps([])).toEqual([])
  })

  it('KS 檢定：完全分開、完全相同、部分重疊', () => {
    const far = ksTwoSample([1, 2, 3, 4, 5], [6, 7, 8, 9, 10])!
    expect(far).toMatchObject({ d: 1, at: 5, fa: 1, fb: 0 })
    expect(far.p).toBeLessThan(0.01)
    const same = ksTwoSample([1, 2, 3], [1, 2, 3])!
    expect(same.d).toBe(0)
    expect(same.p).toBe(1)
    const mid = ksTwoSample([1, 2, 3, 4], [3, 4, 5, 6])!
    expect(mid.d).toBe(0.5)
    expect(mid.at).toBe(2)
    expect(mid.p).toBeGreaterThan(0.3)
    expect(ksTwoSample([], [1])).toBeNull()
  })

  it('Kolmogorov 分配與 DKW 信賴帶', () => {
    expect(kolmogorovQ(0)).toBe(1)
    // 1.358 是 α = 0.05 的臨界值
    expect(kolmogorovQ(1.358)).toBeCloseTo(0.05, 2)
    expect(kolmogorovQ(3)).toBeLessThan(1e-6)
    expect(dkwEpsilon(100, 0.95)).toBeCloseTo(0.1358, 4)
    expect(dkwEpsilon(400, 0.95)).toBeCloseTo(0.0679, 4)
    expect(dkwEpsilon(0)).toBe(1)
  })
})
