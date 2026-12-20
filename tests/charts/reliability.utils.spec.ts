import { describe, expect, it } from 'vitest'
import {
  median,
  niceTarget,
  quadrantMembers,
  quadrantTargets,
  reliabilityQuadrant,
  reliabilityStats,
  reliabilityTrail,
  type FailureEvent,
} from '@/components/library/charts/utils/reliability'

const H = 3_600_000
const T0 = Date.parse('2026-01-01T00:00:00Z')
const at = (h: number) => T0 + h * H
const EV: FailureEvent[] = [
  { equipment: 'A', start: at(10), end: at(12) },
  { equipment: 'A', start: at(11), end: at(13) }, // 與上一筆重疊：停機合併成 3 小時
  { equipment: 'A', start: at(50), end: at(51) },
  { equipment: 'B', start: at(-5), end: at(2) }, // 期間前開始：不算次數，停機裁到 2 小時
  { equipment: 'B', start: at(90), end: at(110) }, // 跨到期間後：裁到 10 小時
  { equipment: 'C', start: 'bad', end: at(1) },
  { equipment: 'D', start: at(20), end: at(19) }, // 結束早於開始：忽略
]

describe('reliability', () => {
  it('MTBF、MTTR、可用度：重疊合併、裁切到期間', () => {
    const s = reliabilityStats(EV, T0, at(100), ['Z', 'A'])
    expect(s.map((x) => x.equipment)).toEqual(['Z', 'A', 'B'])
    expect(s[0]).toMatchObject({ failures: 0, downtime: 0, uptime: 100, mtbf: null, mttr: null, availability: 1 })
    expect(s[1]).toMatchObject({ failures: 3, downtime: 4, uptime: 96, mtbf: 32 })
    expect(s[1].mttr).toBeCloseTo(4 / 3, 9)
    expect(s[1].availability).toBeCloseTo(0.96, 9)
    expect(s[2]).toMatchObject({ failures: 1, downtime: 12, mtbf: 88, mttr: 12 })
    // 期間無效
    expect(reliabilityStats(EV, at(10), at(10))[0]).toMatchObject({ failures: 0, downtime: 0, availability: null })
    expect(reliabilityStats(EV, 'x', at(10))).toHaveLength(2)
  })

  it('中位數、界線、象限', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 3, 2])).toBe(2.5)
    expect(median([Number.NaN])).toBeNull()
    const stats = reliabilityStats(EV, T0, at(100))
    const tg = quadrantTargets(stats)
    expect(tg.mtbf).toBeCloseTo((32 + 88) / 2, 9)
    expect(tg.mttr).toBeCloseTo((4 / 3 + 12) / 2, 9)
    expect(quadrantTargets(stats, { mtbf: 50 }).mtbf).toBe(50)
    const q = (mtbf: number, mttr: number) =>
      reliabilityQuadrant({ equipment: 'x', failures: 1, downtime: 0, uptime: 0, mtbf, mttr, availability: 1 }, { mtbf: 100, mttr: 2 })
    expect(q(50, 5)).toBe('critical')
    expect(q(50, 1)).toBe('reliability')
    expect(q(200, 5)).toBe('maintainability')
    expect(q(200, 1)).toBe('good')
    expect(q(100, 2)).toBe('good') // 等於界線算好
    expect(reliabilityQuadrant(stats[0], { mtbf: null, mttr: 1 })).toBeNull()
    expect(reliabilityQuadrant({ ...stats[0], mtbf: null }, tg)).toBeNull()
  })

  it('分期軌跡', () => {
    const trail = reliabilityTrail(EV, 'A', [
      { label: '前半', start: T0, end: at(30) },
      { label: '後半', start: at(30), end: at(100) },
    ])
    expect(trail.map((x) => [x.label, x.failures])).toEqual([
      ['前半', 2],
      ['後半', 1],
    ])
  })

  it('象限成員依停機排序、界線取兩位有效數字', () => {
    const stats = reliabilityStats(EV, at(0), at(100), ['A', 'B'])
    const t = quadrantTargets(stats, { mtbf: 1000, mttr: 0.1 })
    expect(quadrantMembers(stats, t, 'critical').map((s) => s.equipment)).toEqual(['B', 'A'])
    expect(quadrantMembers(stats, t, 'good')).toEqual([])
    expect(niceTarget(45.67)).toBe(46)
    expect(niceTarget(0.01234)).toBe(0.012)
    expect(niceTarget(0)).toBe(0)
    expect(niceTarget(-3)).toBe(0)
    expect(niceTarget(Number.NaN)).toBe(0)
  })
})
