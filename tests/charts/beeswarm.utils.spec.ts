import { describe, expect, it } from 'vitest'
import { beeswarmDomain, beeswarmGroups, beeswarmRangeSummary, beeswarmSelectionStats, beeswarmStats, beeswarmStatus, fitSwarm, swarmOffsets } from '@/components/library/charts/utils/beeswarm'

describe('beeswarm utils', () => {
  it('beeswarmStatus：低於下限、高於上限、沒有規格', () => {
    expect(beeswarmStatus(1, { lsl: 2 })).toBe('low')
    expect(beeswarmStatus(5, { usl: 4 })).toBe('high')
    expect(beeswarmStatus(3, { lsl: 2, usl: 4 })).toBe('ok')
    expect(beeswarmStatus(3)).toBe('ok')
  })

  it('beeswarmGroups：依 order、非數值略過、沒有組別歸到 fallback、組內依數值排序', () => {
    const gs = beeswarmGroups(
      [
        { value: 5, group: 'B', label: 'b1' },
        { value: 2, group: 'A', id: 7, color: 'red' },
        { value: null, group: 'A' },
        { value: Number.NaN, group: 'A' },
        { value: 1, group: 'A' },
        { value: 9 },
      ],
      { order: ['C', 'A'], spec: { usl: 4 }, fallbackGroup: '?' },
    )
    expect(gs.map((g) => g.name)).toEqual(['C', 'A', 'B', '?'])
    expect(gs[0].points).toEqual([])
    expect(gs[0].stats).toBeNull()
    expect(gs[1].points.map((p) => p.value)).toEqual([1, 2])
    expect(gs[1].points[1]).toMatchObject({ index: 1, id: 7, color: 'red', label: '', status: 'ok' })
    expect(gs[2].points[0]).toMatchObject({ label: 'b1', status: 'high' })
    expect(gs[3].points[0].group).toBe('?')
    // 預設 fallback 是空字串
    expect(beeswarmGroups([{ value: 1 }])[0].name).toBe('')
  })

  it('beeswarmStats：平均、中位數（奇偶）、範圍、超規筆數', () => {
    const g = beeswarmGroups([{ value: 4 }, { value: 1 }, { value: 3 }, { value: 10 }], { spec: { lsl: 2, usl: 8 } })[0]
    expect(g.stats).toEqual({ n: 4, mean: 4.5, median: 3.5, min: 1, max: 10, below: 1, above: 1 })
    const odd = beeswarmGroups([{ value: 4 }, { value: 1 }, { value: 3 }])[0]
    expect(beeswarmStats(odd.points)!.median).toBe(3)
    expect(beeswarmStats([])).toBeNull()
  })

  it('beeswarmDomain：含規格線、只有一個值時撐開、沒有資料', () => {
    const gs = beeswarmGroups([{ value: 2 }, { value: 6 }])
    expect(beeswarmDomain(gs, [1, null, undefined, 9])).toEqual([1, 9])
    expect(beeswarmDomain(beeswarmGroups([{ value: 5 }]))).toEqual([4.5, 5.5])
    expect(beeswarmDomain(beeswarmGroups([{ value: 0 }]))).toEqual([-1, 1])
    expect(beeswarmDomain([])).toEqual([0, 1])
  })

  it('swarmOffsets：分開的點留在中線、重疊的點往兩側推且互不重疊', () => {
    expect(swarmOffsets([0, 100, 200], 4)).toEqual([0, 0, 0])
    const pos = [10, 10, 10, 11, 12, 30]
    const r = 4
    const offs = swarmOffsets(pos, r, 1)
    expect(offs[5]).toBe(0)
    expect(offs[0]).toBe(0)
    // 同一位置的三點：0、+d、−d
    expect(offs.slice(0, 3).sort((a, b) => a - b)).toEqual([-9, 0, 9])
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const dist = Math.hypot(pos[i] - pos[j], offs[i] - offs[j])
        expect(dist).toBeGreaterThanOrEqual(2 * r + 1 - 1e-6)
      }
    }
  })

  it('fitSwarm：放得下不縮、放不下縮小、縮到最小仍放不下回報 overflow 並夾在邊緣', () => {
    const ok = fitSwarm([[0, 50], [0]], 4, 20)
    expect(ok).toMatchObject({ radius: 4, overflow: false })
    const crowd = Array.from({ length: 12 }, () => 10)
    const shrunk = fitSwarm([crowd], 4, 30)
    expect(shrunk.radius).toBeLessThan(4)
    expect(shrunk.overflow).toBe(false)
    const tooMany = fitSwarm([Array.from({ length: 60 }, () => 10)], 4, 10, 2)
    expect(tooMany.radius).toBe(2)
    expect(tooMany.overflow).toBe(true)
    expect(Math.max(...tooMany.offsets[0].map(Math.abs))).toBeLessThanOrEqual(8)
  })

  it('fitSwarm：一組有幾千筆、放不下時依密度散開；其他放不下的組也一樣，放得下的照原本的排', () => {
    /** 中間密、兩邊疏 */
    const bell = (n: number, width: number) => Array.from({ length: n }, (_, i) => 200 + width * Math.sinh(4 * ((i + 0.5) / n - 0.5)) / Math.sinh(2))
    const [big, small, few] = [bell(4000, 150), bell(1000, 40), [10, 50, 90]]
    const { radius, offsets, overflow } = fitSwarm([big, small, few], 4, 20)
    expect({ radius, overflow }).toEqual({ radius: 1.5, overflow: true })
    expect(offsets.map((o) => o.length)).toEqual([4000, 1000, 3])
    const reach = (ps: number[], os: number[], from: number, to: number) => Math.max(...os.filter((_, i) => ps[i] >= from && ps[i] < to).map(Math.abs))
    for (const [ps, os, half] of [[big, offsets[0], 150], [small, offsets[1], 40]] as const) {
      expect(reach(ps, os, 0, 400)).toBeLessThanOrEqual(18.5)
      // 中間最寬，越往外越窄
      expect(reach(ps, os, 190, 210)).toBeGreaterThan(15)
      expect(reach(ps, os, 200 + half * 0.8, 200 + half)).toBeLessThan(10)
    }
    expect(offsets[2]).toEqual([0, 0, 0])
    // 每次結果都一樣；小的那組單獨畫時照原本的，壓在邊緣
    expect(fitSwarm([big, small, few], 4, 20).offsets).toEqual(offsets)
    expect(fitSwarm([small], 4, 20).offsets[0]).not.toEqual(offsets[1])
  })
})

describe('beeswarmRangeSummary / beeswarmSelectionStats', () => {
  const gs = beeswarmGroups(
    [
      { group: 'a', value: 1 },
      { group: 'a', value: 5 },
      { group: 'b', value: 3 },
      { group: 'b', value: 9 },
    ],
    { spec: { usl: 8 } }
  )
  it('範圍內（含端點）的筆數，整體與各組', () => {
    expect(beeswarmRangeSummary(gs, 5, 1)).toEqual({
      lo: 1,
      hi: 5,
      count: 3,
      total: 4,
      share: 0.75,
      groups: [
        { name: 'a', count: 2, n: 2 },
        { name: 'b', count: 1, n: 2 },
      ],
    })
    expect(beeswarmRangeSummary([], 0, 1).share).toBe(0)
  })
  it('選取點的平均、最小、最大與超規筆數', () => {
    const pts = gs.flatMap((g) => g.points)
    expect(beeswarmSelectionStats(pts)).toEqual({ count: 4, mean: 4.5, min: 1, max: 9, out: 1 })
    expect(beeswarmSelectionStats([])).toBeNull()
  })
})
