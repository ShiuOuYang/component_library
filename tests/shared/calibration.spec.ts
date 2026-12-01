import { describe, expect, it } from 'vitest'
import {
  addDays,
  calibrationStatus,
  calibrationSummary,
  dayValue,
  daysUntilDue,
  impactedLots,
  lastCalDate,
  nextDue,
  recordCalibration,
  sortGauges,
  type Gauge,
  type GaugeUsage,
} from '@/components/library/shared/calibration'

const TODAY = '2026-12-01'
const g = (id: string, last: string | undefined, interval = 30, extra: Partial<Gauge> = {}): Gauge => ({ id, name: id, interval, ...(last ? { lastCal: last } : {}), ...extra })

describe('calibration', () => {
  it('日期、上次校驗、下次到期、剩餘天數', () => {
    expect(Number.isNaN(dayValue('2026/12/01'))).toBe(true)
    expect(Number.isNaN(dayValue(undefined))).toBe(true)
    expect(addDays('2026-12-25', 10)).toBe('2027-01-04')
    expect(lastCalDate(g('a', undefined, 30, { results: [{ date: '2026-11-01', asFound: 'pass' }] }))).toBe('2026-11-01')
    expect(lastCalDate(g('a', 'bad'))).toBeNull()
    expect(nextDue(g('a', '2026-11-01'))).toBe('2026-12-01')
    expect(nextDue(g('a', '2026-11-01', 0))).toBeNull()
    expect(daysUntilDue(g('a', '2026-11-01'), TODAY)).toBe(0)
    expect(daysUntilDue(g('a', '2026-11-01'), 'x')).toBeNull()
    expect(daysUntilDue(g('a', undefined), TODAY)).toBeNull()
  })

  it('狀態、排序、摘要', () => {
    const list = [
      g('OK', '2026-11-20', 365),
      g('DUE2', '2026-11-20', 20),
      g('OVER', '2026-10-01'),
      g('NEVER', undefined),
      g('RET', '2026-01-01', 30, { retired: true }),
      g('DUE1', '2026-11-20', 15),
    ]
    expect(list.map((x) => calibrationStatus(x, TODAY))).toEqual(['ok', 'due', 'overdue', 'never', 'retired', 'due'])
    expect(calibrationStatus(g('a', '2026-11-20', 20), TODAY, 5)).toBe('ok')
    expect(sortGauges(list, TODAY).map((x) => x.id)).toEqual(['OVER', 'NEVER', 'DUE1', 'DUE2', 'OK', 'RET'])
    expect(sortGauges([g('B10', '2026-11-20', 365), g('B2', '2026-11-20', 365)], TODAY).map((x) => x.id)).toEqual(['B2', 'B10'])
    expect(calibrationSummary(list, TODAY)).toEqual({ overdue: 1, due: 2, ok: 1, never: 1, retired: 1 })
  })

  it('超差影響評估', () => {
    const gauge = g('G1', undefined, 365, {
      results: [
        { date: '2026-11-20', asFound: 'fail', asLeft: 'pass' },
        { date: '2025-11-18', asFound: 'pass' },
        { date: '2024-11-15', asFound: 'fail', asLeft: 'fail' },
        { date: '2024-06-01', asFound: 'fail' },
        { date: 'bad', asFound: 'fail' },
      ],
    })
    const usage: GaugeUsage[] = [
      { gaugeId: 'G1', lot: 'A', date: '2026-05-01' },
      { gaugeId: 'G1', lot: 'B', date: '2026-11-20' }, // 校驗當天：含
      { gaugeId: 'G1', lot: 'C', date: '2025-11-18' }, // 上次合格當天：不含
      { gaugeId: 'G1', lot: 'D', date: '2026-01-02' },
      { gaugeId: 'G1', lot: 'E', date: '2024-08-01' },
      { gaugeId: 'G2', lot: 'X', date: '2026-05-01' },
      { gaugeId: 'G1', lot: 'Y', date: 'nope' },
    ]
    const im = impactedLots(gauge, usage)
    expect(im.map((x) => [x.until, x.since, x.usage.map((u) => u.lot)])).toEqual([
      ['2026-11-20', '2025-11-18', ['D', 'A', 'B']],
      ['2024-11-15', null, ['E']], // 之前沒有調整後合格的紀錄：之前全部
      ['2024-06-01', null, []],
    ])
    expect(impactedLots(g('G3', '2026-01-01'), usage)).toEqual([])
  })

  it('登錄校驗結果', () => {
    const before = g('G', '2026-01-01', 30, { results: [{ date: '2026-01-01', asFound: 'pass' }] })
    const after = recordCalibration(before, { date: '2026-12-01', asFound: 'pass', certNo: 'C1' })
    expect(after.lastCal).toBe('2026-12-01')
    expect(after.results!.map((r) => r.date)).toEqual(['2026-12-01', '2026-01-01'])
    expect(before.results).toHaveLength(1)
    expect(recordCalibration(g('H', undefined), { date: '2026-12-01', asFound: 'fail' }).results).toHaveLength(1)
  })
})
