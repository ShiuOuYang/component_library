import { describe, expect, it } from 'vitest'
import { chiSquareP, isEvent, kaplanMeier, logRank, survivalAt, survivalGroups, survivalQuantile } from '@/components/library/charts/utils/survival'

const rec = (rows: number[][]) => rows.map(([time, e]) => ({ time, event: e === 1, datum: {} }))

describe('survival：Kaplan–Meier', () => {
  it('階梯、風險數、Greenwood + log-log 信賴區間；同時間的設限算在故障之後', () => {
    const st = kaplanMeier(rec([[1, 1], [2, 0], [3, 1], [3, 0], [5, 1], [6, 0]]))
    expect(st.map((s) => [s.time, s.atRisk, s.events, s.censored])).toEqual([
      [0, 6, 0, 0],
      [1, 6, 1, 0],
      [2, 5, 0, 1],
      [3, 4, 1, 1],
      [5, 2, 1, 0],
      [6, 1, 0, 1],
    ])
    expect(st[1].survival).toBeCloseTo(5 / 6, 6)
    expect(st[1].lower).toBeCloseTo(0.273, 3)
    expect(st[1].upper).toBeCloseTo(0.975, 3)
    expect(st[3].survival).toBeCloseTo(0.625, 6)
    expect(st[4].survival).toBeCloseTo(0.3125, 6)
    expect(st[0]).toMatchObject({ survival: 1, lower: 1, upper: 1 })
  })

  it('survivalAt 取階梯值；survivalQuantile 第一次降到 p 以下的時間', () => {
    const st = kaplanMeier(rec([[1, 1], [2, 0], [3, 1], [3, 0], [5, 1], [6, 0]]))
    expect(survivalAt(st, 0.5)).toBe(1)
    expect(survivalAt(st, 4)).toBeCloseTo(0.625, 6)
    expect(survivalQuantile(st, 0.5)).toBe(5)
    expect(survivalQuantile(st, 0.1)).toBeNull()
    expect(survivalAt([], 1)).toBeNull()
  })

  it('isEvent 接受布林、數字與常見字串', () => {
    expect(isEvent(true)).toBe(true)
    expect(isEvent(1)).toBe(true)
    expect(isEvent(0)).toBe(false)
    expect(isEvent(' Failed ')).toBe(true)
    expect(isEvent('censored')).toBe(false)
    expect(isEvent(null)).toBe(false)
  })
})

describe('survival：分組與 log-rank', () => {
  const data = [
    ...[2, 3, 4, 5, 6, 7, 8, 9].map((t) => ({ t, e: 1, g: 'A' })),
    ...[10, 12, 14, 15, 18, 20, 22, 25].map((t, i) => ({ t, e: i % 3 ? 1 : 0, g: 'B' })),
  ]

  it('依 groups 排序、沒列到的接在後面；每組樣本數、故障數、中位壽命', () => {
    const gs = survivalGroups(data, { timeField: 't', eventField: 'e', groupField: 'g', groups: ['B'] })
    expect(gs.map((g) => [g.key, g.n, g.events, g.median])).toEqual([
      ['B', 8, 5, 20],
      ['A', 8, 8, 5],
    ])
  })

  it('log-rank 兩組差很多時 p 很小；只有一組時為 null', () => {
    const gs = survivalGroups(data, { timeField: 't', eventField: 'e', groupField: 'g' })
    const lr = logRank(gs)!
    expect(lr.df).toBe(1)
    expect(lr.chi2).toBeCloseTo(16.94, 2)
    expect(lr.p).toBeLessThan(0.001)
    expect(logRank([gs[0]])).toBeNull()
  })

  it('chiSquareP 對應常見臨界值', () => {
    expect(chiSquareP(3.841, 1)).toBeCloseTo(0.05, 3)
    expect(chiSquareP(5.991, 2)).toBeCloseTo(0.05, 3)
    expect(chiSquareP(0, 1)).toBe(1)
  })
})
