import { describe, expect, it } from 'vitest'
import { checkDoseReading, doseHeadroom, doseStatus, doseTotals, nextDoseId, parsePeriod, type DoseReading } from '@/components/library/shared/radiationDose'

const r = (person: string, period: string, hp10: number, hp007?: number): DoseReading => ({ id: `${person}${period}`, person, period, hp10, ...(hp007 !== undefined ? { hp007 } : {}), at: 0 })
const list = [r('A', '2026-01', 0.4, 0.5), r('A', '2026-02', 2.3, 3), r('A', '2025-06', 12), r('A', '2021-12', 30), r('A', '2022-01', 5), r('B', '2026-01', 1)]

describe('radiationDose', () => {
  it('解析月份', () => {
    expect(parsePeriod('2026-03')).toEqual({ year: 2026, month: 3 })
    expect(parsePeriod('2026-13')).toBeNull()
    expect(parsePeriod('26-03')).toBeNull()
  })

  it('累計當年、五年與皮膚劑量，標出超過調查基準的月份', () => {
    const t = doseTotals(list, 'A', 2026)
    expect(t).toMatchObject({ ytd: 2.7, fiveYear: 19.7, skin: 3.5, flagged: [2] })
    expect(t.months.slice(0, 3)).toEqual([0.4, 2.3, null])
    expect(doseTotals(list, 'A', 2025).fiveYear).toBe(47)
  })

  it('狀態與剩餘劑量', () => {
    expect(doseStatus(doseTotals(list, 'A', 2026))).toBe('investigate')
    expect(doseStatus(doseTotals(list, 'B', 2026))).toBe('ok')
    expect(doseStatus(doseTotals([...list, r('B', '2026-03', 19)], 'B', 2026))).toBe('warn')
    expect(doseStatus(doseTotals([r('C', '2026-01', 51)], 'C', 2026))).toBe('over')
    expect(doseStatus(doseTotals([r('C', '2026-01', 1, 501)], 'C', 2026))).toBe('over')
    expect(doseStatus(doseTotals([r('C', '2023-01', 45), r('C', '2024-01', 40)], 'C', 2026))).toBe('warn')
    expect(doseHeadroom(doseTotals(list, 'A', 2026))).toBe(47.3)
    expect(doseHeadroom(doseTotals([r('C', '2023-01', 45), r('C', '2024-01', 45)], 'C', 2026))).toBe(10)
  })

  it('檢查讀值與編號', () => {
    expect(checkDoseReading(list, { person: ' ', period: '2026-03', hp10: 1 })).toBe('noPerson')
    expect(checkDoseReading(list, { person: 'A', period: '2026/03', hp10: 1 })).toBe('badPeriod')
    expect(checkDoseReading(list, { person: 'A', period: '2026-03', hp10: -1 })).toBe('badValue')
    expect(checkDoseReading(list, { person: 'A', period: '2026-03', hp10: 1, hp007: Number.NaN })).toBe('badValue')
    expect(checkDoseReading(list, { person: 'A', period: '2026-02', hp10: 1 })).toBe('duplicate')
    expect(checkDoseReading(list, { person: 'A', period: '2026-03', hp10: 0 })).toBeNull()
    expect(nextDoseId([{ ...list[0], id: 'RD-202603-004' }], '2026-03')).toBe('RD-202603-005')
  })
})
