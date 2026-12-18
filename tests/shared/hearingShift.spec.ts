import { describe, expect, it } from 'vitest'
import { checkAudiogram, hearingBaseline, hearingShift, nextHearingId, stsAverage, type Audiogram, type HearingTest } from '@/components/library/shared/hearingShift'

const ag = (r: [number, number, number], l: [number, number, number]): Audiogram => ({
  right: { 500: 10, 1000: 10, 2000: r[0], 3000: r[1], 4000: r[2] },
  left: { 500: 10, 1000: 10, 2000: l[0], 3000: l[1], 4000: l[2] },
})
const test = (id: string, at: number, a: Audiogram, baseline?: boolean): HearingTest => ({ id, person: 'A', at, audiogram: a, ...(baseline ? { baseline } : {}) })

describe('hearingShift', () => {
  it('2k/3k/4k 平均，缺值為 null', () => {
    expect(stsAverage({ 2000: 10, 3000: 15, 4000: 25 })).toBe(16.7)
    expect(stsAverage({ 2000: 10, 3000: 15 })).toBeNull()
  })

  it('平均升高達 10 dB 為閾值偏移，目前平均達 25 dB 列為需記錄', () => {
    const r = hearingShift(ag([10, 15, 20], [0, 5, 10]), ag([25, 30, 35], [10, 15, 20]))
    expect(r.right).toEqual({ base: 15, avg: 30, shift: 15, sts: true, recordable: true })
    expect(r.left).toEqual({ base: 5, avg: 15, shift: 10, sts: true, recordable: false })
    expect(r.sts).toBe(true)
    expect(r.recordable).toBe(true)
    const s = hearingShift(ag([10, 15, 20], [10, 15, 20]), ag([15, 20, 30], [5, 15, 20]), { sts: 10 })
    expect(s.right.shift).toBe(6.7)
    expect(s.left.shift).toBe(-1.7)
    expect(s.sts).toBe(false)
    expect(hearingShift(ag([0, 0, 0], [0, 0, 0]), ag([5, 5, 5], [0, 0, 0]), { sts: 5, recordable: 5 }).recordable).toBe(true)
  })

  it('基準取最近一筆標記的紀錄，否則最早一筆', () => {
    const a = ag([0, 0, 0], [0, 0, 0])
    const list = [test('t2', 2, a), test('t1', 1, a), test('t3', 3, a)]
    expect(hearingBaseline(list, 'A')?.id).toBe('t1')
    expect(hearingBaseline([...list, test('t4', 4, a, true), test('t5', 5, a)], 'A')?.id).toBe('t4')
    expect(hearingBaseline(list, 'B')).toBeUndefined()
  })

  it('檢查聽力圖與編號', () => {
    expect(checkAudiogram(ag([0, 0, 0], [0, 0, 0]))).toBeNull()
    expect(checkAudiogram({ right: { 2000: 0, 3000: 0 }, left: {} })).toBe('incomplete')
    expect(checkAudiogram({ right: { 2000: 0, 3000: 0, 4000: 125 }, left: {} })).toBe('outOfRange')
    const at = new Date(2026, 11, 18).getTime()
    expect(nextHearingId([], at)).toBe('HR-261218-001')
    expect(nextHearingId([test('HR-261218-004', 0, ag([0, 0, 0], [0, 0, 0])), test('HR-261217-009', 0, ag([0, 0, 0], [0, 0, 0]))], at)).toBe('HR-261218-005')
  })
})
