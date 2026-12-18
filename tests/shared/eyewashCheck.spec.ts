import { describe, expect, it } from 'vitest'
import { checkEwRecord, ewMeasureIssues, ewStatus, nextEwId, type EwRecord } from '@/components/library/shared/eyewashCheck'

const D = 86_400_000
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const rec = (p: Partial<EwRecord>): EwRecord => ({ id: 'x', at: T0, station: 'A', failed: [], pass: true, ...p })

describe('eyewashCheck', () => {
  it('量測值判定', () => {
    expect(ewMeasureIssues('eyewash', 20, 1.5)).toEqual([])
    expect(ewMeasureIssues('eyewash', 15, 1.4)).toEqual(['tooCold', 'lowFlow'])
    expect(ewMeasureIssues('shower', 40, 80)).toEqual(['tooHot'])
    expect(ewMeasureIssues('combo', null, 60)).toEqual(['lowFlow'])
  })
  it('狀態依最新一筆與週期', () => {
    expect(ewStatus([], 'A', T0).status).toBe('never')
    expect(ewStatus([rec({})], 'A', T0 + 2 * D).status).toBe('ok')
    expect(ewStatus([rec({})], 'A', T0 + 6.5 * D).status).toBe('dueSoon')
    expect(ewStatus([rec({})], 'A', T0 + 8 * D)).toMatchObject({ status: 'overdue', due: T0 + 7 * D })
    expect(ewStatus([rec({}), rec({ at: T0 + D, pass: false })], 'A', T0 + 2 * D).status).toBe('failed')
    expect(ewStatus([rec({})], 'A', T0 + 20 * D, 30).status).toBe('ok')
  })
  it('每個項目都要勾選', () => {
    const all = { activated: true, clearWater: true, unobstructed: true, signage: true, covers: false, noLeak: true }
    expect(checkEwRecord(undefined, all)).toBe('noStation')
    expect(checkEwRecord({ id: 'A', name: 'A', kind: 'eyewash' }, { activated: true })).toBe('unchecked')
    expect(checkEwRecord({ id: 'A', name: 'A', kind: 'eyewash' }, all)).toBeNull()
    expect(nextEwId([rec({ id: 'EW-261218-002' })], T0)).toBe('EW-261218-003')
  })
})
