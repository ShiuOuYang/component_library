import { describe, expect, it } from 'vitest'
import { checkFitTest, fitAddMonths, fitOverall, fitStatus, nextFitId, type FitExercise, type FitRecord } from '@/components/library/shared/respiratorFit'

const EX: FitExercise[] = [
  { id: 'a', label: 'A' },
  { id: 'b', label: 'B' },
  { id: 'g', label: 'G', excluded: true },
  { id: 'c', label: 'C' },
]
const D = (y: number, m: number, d: number) => new Date(y, m - 1, d).getTime()
const rec = (p: Partial<FitRecord>): FitRecord => ({ id: 'x', at: D(2026, 1, 1), person: 'A', mask: 'm', maskName: 'M', maskType: 'halfMask', factors: {}, overall: 200, pass: true, ...p })

describe('respiratorFit', () => {
  it('整體密合係數是調和平均，排除不計的動作', () => {
    expect(fitOverall(EX, { a: 100, b: 100, c: 100, g: 1 })).toBe(100)
    // 3 ÷ (1/200 + 1/100 + 1/400) = 171.4
    expect(fitOverall(EX, { a: 200, b: 100, c: 400 })).toBe(171)
  })
  it('有動作沒填或非正數時為 null', () => {
    expect(fitOverall(EX, { a: 100, b: 100 })).toBeNull()
    expect(fitOverall(EX, { a: 100, b: 0, c: 100 })).toBeNull()
    expect(fitOverall([], {})).toBeNull()
  })
  it('檢查順序：人員、面體、完整度', () => {
    const m = { id: 'm', name: 'M', type: 'halfMask' as const }
    expect(checkFitTest(' ', m, EX, {})).toBe('noPerson')
    expect(checkFitTest('A', undefined, EX, {})).toBe('noMask')
    expect(checkFitTest('A', m, EX, { a: 1 })).toBe('incomplete')
    expect(checkFitTest('A', m, EX, { a: 1, b: 2, c: 3 })).toBeNull()
  })
  it('加月份時月底對齊', () => {
    expect(fitAddMonths(D(2026, 1, 31), 1)).toBe(D(2026, 2, 28))
    expect(fitAddMonths(D(2026, 3, 15), 12)).toBe(D(2027, 3, 15))
  })
  it('狀態以最新一筆為準', () => {
    const now = D(2026, 6, 1)
    expect(fitStatus([], 'A', now).status).toBe('none')
    expect(fitStatus([rec({ nextDue: D(2026, 12, 1) })], 'A', now).status).toBe('valid')
    expect(fitStatus([rec({ nextDue: D(2026, 6, 20) })], 'A', now).status).toBe('dueSoon')
    expect(fitStatus([rec({ nextDue: D(2026, 5, 1) })], 'A', now).status).toBe('expired')
    const list = [rec({ at: D(2026, 1, 1), nextDue: D(2027, 1, 1) }), rec({ at: D(2026, 2, 1), pass: false })]
    expect(fitStatus(list, 'A', now).status).toBe('failed')
    expect(fitStatus(list, 'B', now).status).toBe('none')
  })
  it('編號依日期流水', () => {
    const at = D(2026, 12, 18)
    expect(nextFitId([], at)).toBe('FT-261218-001')
    expect(nextFitId([rec({ id: 'FT-261218-004' }), rec({ id: 'FT-261217-009' })], at)).toBe('FT-261218-005')
  })
})
