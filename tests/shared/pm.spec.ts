import { describe, expect, it } from 'vitest'
import { dayDiff, dayKey, pmRecordId, groupByEquipment, planState, pmCompliance, pmTime, projectDues, recordsOf, type PmPlan, type PmRecord } from '@/components/library/shared/pm'

const day = (n: number) => new Date(2026, 10, 20 + n, 9, 0).getTime() // 2026-11-20 + n 天
const NOW = day(0)

describe('pm 到期計算', () => {
  it('依時間：從最近一次完成起算，剩餘天數與狀態', () => {
    const plan: PmPlan = { id: 'a', equipment: 'E1', title: '清洗', everyDays: 7 }
    const recs: PmRecord[] = [
      { id: '1', planId: 'a', date: day(-10) },
      { id: '2', planId: 'a', date: day(-4) },
      { id: 'x', planId: 'other', date: day(-1) },
    ]
    const s = planState(plan, recs, NOW)
    expect(s.records.map((r) => r.id)).toEqual(['1', '2'])
    expect(dayKey(s.nextDate!)).toBe('2026-11-23')
    expect(s.daysLeft).toBe(3)
    expect(s.status).toBe('due')
    expect(planState(plan, recs, NOW, { dueSoonDays: 2 }).status).toBe('ok')
    expect(planState(plan, recs, day(4)).status).toBe('overdue')
    expect(planState(plan, recs, day(4)).daysLeft).toBe(-1)
  })

  it('依用量與兩者先到者；沒有起算點時未排程', () => {
    const usage: PmPlan = { id: 'u', equipment: 'E', title: '吸嘴', everyUsage: 1000, currentUsage: 1950 }
    const recs: PmRecord[] = [{ id: '1', planId: 'u', date: day(-5), usage: 1000 }]
    const s = planState(usage, recs, NOW)
    expect(s.nextUsage).toBe(2000)
    expect(s.usageLeft).toBe(50)
    expect(s.usageRatio).toBeCloseTo(0.95)
    expect(s.status).toBe('due')
    expect(planState({ ...usage, currentUsage: 2100 }, recs, NOW).status).toBe('overdue')
    expect(planState({ ...usage, currentUsage: 1200 }, recs, NOW).status).toBe('ok')
    // 沒有紀錄：從 startUsage（預設 0）起算
    expect(planState({ ...usage, currentUsage: 300 }, [], NOW).nextUsage).toBe(1000)
    // 紀錄沒有用量讀值：無法推算下一次用量
    expect(planState(usage, [{ id: '1', planId: 'u', date: day(-1) }], NOW).nextUsage).toBeNull()
    // 兩者：時間還早、用量超過 → 逾期
    const both: PmPlan = { ...usage, everyDays: 30, currentUsage: 2100 }
    expect(planState(both, recs, NOW).status).toBe('overdue')
    // 沒有週期、或依時間但沒有起算日
    expect(planState({ id: 'n', equipment: 'E', title: 'x' }, [], NOW).status).toBe('unscheduled')
    expect(planState({ id: 'n', equipment: 'E', title: 'x', everyDays: 5 }, [], NOW).status).toBe('unscheduled')
    expect(planState({ id: 'n', equipment: 'E', title: 'x', everyDays: 5, start: '2026-11-10' }, [], NOW).status).toBe('overdue')
  })

  it('日期工具與分組排序', () => {
    expect(new Date(pmTime('2026-03-05')!).getDate()).toBe(5) // 當地午夜，不是 UTC
    expect(pmTime('bad')).toBeNull()
    expect(dayDiff(day(3), day(0) + 5 * 3600_000)).toBe(3)
    const plans: PmPlan[] = [
      { id: 'ok', equipment: 'B', title: 'ok', everyDays: 30, start: day(-1) },
      { id: 'late', equipment: 'A', title: 'late', everyDays: 1, start: day(-5) },
      { id: 'due', equipment: 'B', title: 'due', everyDays: 3, start: day(-1) },
      { id: 'none', equipment: 'B', title: 'none' },
    ]
    const g = groupByEquipment(plans.map((p) => planState(p, [], NOW)))
    expect(g.map((x) => x.equipment)).toEqual(['B', 'A'])
    expect(g[0].states.map((s) => s.plan.id)).toEqual(['due', 'ok', 'none'])
    expect(recordsOf(plans[0], [{ id: 'z', planId: 'ok', date: 'nope' }])).toEqual([])
    expect(pmRecordId()).not.toBe(pmRecordId())
  })
})

describe('pm 達成率', () => {
  const plan: PmPlan = { id: 'a', equipment: 'E', title: '清洗', everyDays: 7, start: day(-30) }
  const recs: PmRecord[] = [
    { id: '1', planId: 'a', date: day(-23) }, // 到期 -23：準時
    { id: '2', planId: 'a', date: day(-14) }, // 到期 -16：晚 2 天
    { id: '3', planId: 'a', date: day(-7) }, // 到期 -7：當天完成
  ]
  it('每次對照當時的到期日；寬限天數；逾期未做算一次', () => {
    const c = pmCompliance([plan], recs, NOW)
    expect(c.total).toBe(3)
    expect(c.onTime).toBe(2)
    expect(c.late).toBe(1)
    expect(c.occurrences[1].lateDays).toBe(2)
    expect(c.rate).toBeCloseTo(2 / 3)
    expect(pmCompliance([plan], recs, NOW, {}, 2).onTime).toBe(3)
    // 下次到期 0 → 明天已逾期
    const later = pmCompliance([plan], recs, day(1))
    expect(later.missed).toBe(1)
    expect(later.total).toBe(4)
    // 統計範圍
    expect(pmCompliance([plan], recs, NOW, { from: day(-15), to: day(0) }).total).toBe(2)
  })

  it('用量超過算未達成；沒有起算點的第一筆不評估；沒有週期的不算', () => {
    const u: PmPlan = { id: 'u', equipment: 'E', title: '吸嘴', everyUsage: 1000, currentUsage: 1500 }
    const r: PmRecord[] = [
      { id: '1', planId: 'u', date: day(-20), usage: 900 },
      { id: '2', planId: 'u', date: day(-10), usage: 2050 },
      { id: '3', planId: 'u', date: day(-5) }, // 沒有讀值：無法評估
    ]
    const c = pmCompliance([u, { id: 'n', equipment: 'E', title: 'n' }], r, NOW)
    expect(c.occurrences.map((o) => o.onTime)).toEqual([true, false])
    expect(c.rate).toBe(0.5)
    const noStart: PmPlan = { id: 'd', equipment: 'E', title: 'd', everyDays: 7 }
    expect(pmCompliance([noStart], [{ id: '1', planId: 'd', date: day(-3) }], NOW).total).toBe(0)
    expect(pmCompliance([], [], NOW).rate).toBeNull()
  })
})

describe('pm 月曆預定', () => {
  it('依時間重複；只依用量的用 usagePerDay 推估；兩者取較早', () => {
    const plans: PmPlan[] = [
      { id: 'd', equipment: 'E', title: 'd', everyDays: 7, start: day(-2) },
      { id: 'u', equipment: 'E', title: 'u', everyUsage: 1000, currentUsage: 700, usagePerDay: 100 },
      { id: 'b', equipment: 'E', title: 'b', everyDays: 30, everyUsage: 1000, currentUsage: 500, usagePerDay: 100, start: day(-1) },
      { id: 'x', equipment: 'E', title: 'x', everyUsage: 1000, currentUsage: 10 }, // 沒有 usagePerDay：不推估
    ]
    const dues = projectDues(plans, [], NOW, day(0), day(14))
    const keys = (id: string) => dues.filter((d) => d.plan.id === id).map((d) => dayKey(d.date))
    expect(keys('d')).toEqual(['2026-11-25', '2026-12-02'])
    expect(keys('u')).toEqual(['2026-11-23', '2026-12-03'])
    expect(dues.find((d) => d.plan.id === 'u')!.estimated).toBe(true)
    expect(keys('b')).toEqual(['2026-11-25'])
    expect(keys('x')).toEqual([])
    // 已逾期的到期日在範圍內也列出
    expect(projectDues([plans[0]], [], day(10), day(0), day(10)).map((d) => dayKey(d.date))).toEqual(['2026-11-25'])
  })
})
