import { describe, expect, it } from 'vitest'
import { checkLeakInput, leakEvaluate, leakMaxDrop, leakRate, leakSummary, nextLeakId, type LeakRecord } from '@/components/library/shared/leakTest'

const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const c = { volume: 250, seconds: 10, limit: 5, fill: 300 }

describe('leakTest', () => {
  it('洩漏率與允許壓降', () => {
    // 250 mL × (0.4 ÷ 101.325) ÷ (10 ÷ 60) = 5.92 sccm
    expect(leakRate(250, 0.4, 10)).toBe(5.92)
    expect(leakRate(250, 0, 10)).toBe(0)
    expect(leakRate(250, 1, 0)).toBe(Infinity)
    // 5 × (10 ÷ 60) × 101.325 ÷ 250 = 0.338 kPa
    expect(leakMaxDrop(c)).toBe(0.338)
    expect(leakMaxDrop({ ...c, volume: 0 })).toBe(Infinity)
  })

  it('合格、洩漏與大漏', () => {
    expect(leakEvaluate(c, { p1: 299.6, p2: 299.4 })).toEqual({ dp: 0.2, rate: 2.96, maxDp: 0.338, verdict: 'pass' })
    expect(leakEvaluate(c, { p1: 299.6, p2: 299.2 })).toMatchObject({ rate: 5.92, verdict: 'fail' })
    expect(leakEvaluate(c, { p1: 260, p2: 259.99 }).verdict).toBe('gross')
    expect(leakEvaluate({ ...c, grossPct: 20 }, { p1: 260, p2: 259.99 }).verdict).toBe('pass')
    expect(leakEvaluate({ volume: 250, seconds: 10, limit: 5 }, { p1: 100, p2: 99.9 }).verdict).toBe('pass')
  })

  it('欄位檢查', () => {
    expect(checkLeakInput({}, { p1: 1, p2: 1 })).toBe('noConditions')
    expect(checkLeakInput({ ...c, seconds: 0 }, { p1: 1, p2: 1 })).toBe('noConditions')
    expect(checkLeakInput(c, { p1: 1, p2: null })).toBe('noReadings')
    expect(checkLeakInput(c, { p1: 1, p2: 1.2 })).toBe('pressureRise')
    expect(checkLeakInput(c, { p1: 1, p2: 1 })).toBeNull()
  })

  it('統計與編號', () => {
    const mk = (id: string, verdict: 'pass' | 'fail' | 'gross') => ({ id, at: T0, result: { verdict } }) as LeakRecord
    expect(leakSummary([])).toEqual({ total: 0, pass: 0, fail: 0, gross: 0, yieldPct: null })
    expect(leakSummary([mk('a', 'pass'), mk('b', 'pass'), mk('c', 'fail'), mk('d', 'gross'), mk('e', 'pass'), mk('f', 'pass')])).toEqual({ total: 6, pass: 4, fail: 1, gross: 1, yieldPct: 66.7 })
    expect(nextLeakId([mk('LK-261218-009', 'pass')], T0)).toBe('LK-261218-010')
    expect(nextLeakId([], T0)).toBe('LK-261218-001')
  })
})
