import { describe, expect, it } from 'vitest'
import { cfdPoints, cfdStartIndex, summarizeCfdRange, summarizeFlow, type CfdSnapshot } from '@/components/library/charts/utils/cumulativeFlow'

const STAGES = ['待辦', '加工', '完成']
const DATA: CfdSnapshot[] = [
  { date: '2026-01-03', counts: { 待辦: 5, 加工: 6, 完成: 6 } },
  { date: '2026-01-01', counts: { 待辦: 5, 加工: 4, 完成: 0 } },
  { date: '2026-01-04', counts: { 待辦: 5, 加工: 5, 完成: 11 } },
  { date: 'not a date', counts: { 待辦: 99 } },
  { date: '2026-01-02', counts: { 待辦: 5, 加工: 6, 完成: 2 } },
]

describe('cumulativeFlow', () => {
  it('起算階段', () => {
    expect(cfdStartIndex(STAGES)).toBe(1) // 三個以上跳過待辦
    expect(cfdStartIndex(STAGES, '待辦')).toBe(0)
    expect(cfdStartIndex(STAGES, '不存在')).toBe(1)
    expect(cfdStartIndex(['加工', '完成'])).toBe(0)
  })

  it('依日期排序、累計、WIP 與水平量到的交期', () => {
    const pts = cfdPoints(DATA, STAGES)
    expect(pts.map((p) => p.date)).toEqual(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04'])
    expect(pts[0]).toMatchObject({ counts: [5, 4, 0], cum: [9, 4, 0], arrivals: 4, departures: 0, wip: 4 })
    expect(pts.map((p) => p.wip)).toEqual([4, 6, 6, 5])
    // 1/1 到達 4 件：1/2 完成 2、1/3 完成 6 → 內插在 1/2 之後半天 → 1.5 天
    expect(pts[0].leadTime).toBeCloseTo(1.5, 9)
    // 1/2 到達 8 件：1/3 完成 6、1/4 完成 11 → 再 0.4 天 → 1.4 天
    expect(pts[1].leadTime).toBeCloseTo(1.4, 9)
    expect(pts[2].leadTime).toBeNull() // 之後追不上
    expect(pts[3].leadTime).toBeNull()
    // 從待辦起算
    expect(cfdPoints(DATA, STAGES, '待辦')[0]).toMatchObject({ arrivals: 9, wip: 9 })
    // 負數與缺漏當 0；已全部完成的那天交期是 0
    expect(cfdPoints([{ date: '2026-01-01', counts: { 待辦: -3, 完成: 5 } }], STAGES)[0]).toMatchObject({ counts: [0, 0, 5], wip: 0, leadTime: 0 })
    expect(cfdPoints(DATA, [])).toEqual([])
  })

  it('摘要：平均 WIP、產出率、利特爾法則、瓶頸', () => {
    const s = summarizeFlow(cfdPoints(DATA, STAGES), STAGES)
    expect(s.days).toBe(3)
    expect(s.avgWip).toBeCloseTo(5.25, 9)
    expect(s.throughput).toBeCloseTo(11 / 3, 9)
    expect(s.arrivalRate).toBeCloseTo(4, 9)
    expect(s.leadTime).toBeCloseTo(5.25 / (11 / 3), 9)
    expect(s.observedLeadTime).toBeCloseTo(1.45, 9)
    expect(s.bottleneck).toEqual({ stage: '加工', from: 4, to: 5 })
    // 只有一天：無法算產出率
    const one = summarizeFlow(cfdPoints(DATA.slice(0, 1), STAGES), STAGES)
    expect(one).toMatchObject({ days: 0, throughput: null, arrivalRate: null, leadTime: null })
    // 沒有完成：產出率 0 → 交期無法估算；件數沒有增加 → 沒有瓶頸
    const stuck = cfdPoints(
      [
        { date: '2026-01-01', counts: { 加工: 3 } },
        { date: '2026-01-05', counts: { 加工: 3 } },
      ],
      STAGES,
    )
    expect(summarizeFlow(stuck, STAGES)).toMatchObject({ throughput: 0, leadTime: null, observedLeadTime: null, bottleneck: null })
    // 兩個階段都增加：取增加最多的
    const two = ['待辦', 'A', 'B', '完成']
    const g = cfdPoints(
      [
        { date: '2026-01-01', counts: { A: 1, B: 1 } },
        { date: '2026-01-02', counts: { A: 3, B: 6 } },
      ],
      two,
    )
    expect(summarizeFlow(g, two).bottleneck?.stage).toBe('B')
    expect(summarizeFlow([], STAGES)).toMatchObject({ days: 0, avgWip: 0, bottleneck: null })
  })
})

describe('summarizeCfdRange', () => {
  it('期間摘要：新進、完成、WIP 變化與期間內的產出率；順序不拘、超出範圍夾住', () => {
    const stages = ['待辦', '加工', '完成']
    const pts = cfdPoints(
      [
        { date: '2026-01-01', counts: { 待辦: 5, 加工: 4, 完成: 0 } },
        { date: '2026-01-02', counts: { 待辦: 5, 加工: 6, 完成: 2 } },
        { date: '2026-01-03', counts: { 待辦: 5, 加工: 6, 完成: 6 } },
      ],
      stages,
    )
    const r = summarizeCfdRange(pts, stages, 2, 0)!
    expect(r).toMatchObject({ from: '2026-01-01', to: '2026-01-03', arrived: 8, completed: 6, wipChange: 2, days: 2, throughput: 3 })
    expect(r.bottleneck).toMatchObject({ stage: '加工', from: 4, to: 6 })
    expect(summarizeCfdRange(pts, stages, -5, 99)!.to).toBe('2026-01-03')
    expect(summarizeCfdRange([], stages, 0, 1)).toBeNull()
  })
})
