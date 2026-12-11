import { describe, expect, it } from 'vitest'
import { inspectionStatus, markInspected } from '@/components/library/shared/inspectionDue'

const MIN = 60_000
const anchor = { at: 0, qty: 100 }

describe('inspectionDue', () => {
  it('counts down by quantity and time, whichever comes first', () => {
    const rule = { everyQty: 50, everyMs: 120 * MIN }
    let s = inspectionStatus(rule, anchor, 110, 30 * MIN)
    expect(s).toMatchObject({ state: 'ok', sinceQty: 10, qtyLeft: 40, msLeft: 90 * MIN, trigger: 'time' })
    expect(s.ratio).toBeCloseTo(0.25)
    s = inspectionStatus(rule, anchor, 142, 30 * MIN)
    expect(s).toMatchObject({ state: 'soon', trigger: 'qty', qtyLeft: 8 })
    expect(inspectionStatus(rule, anchor, 150, 30 * MIN).state).toBe('due')
    expect(inspectionStatus(rule, anchor, 151, 30 * MIN).state).toBe('overdue')
    expect(inspectionStatus(rule, anchor, 110, 120 * MIN).state).toBe('due')
    expect(inspectionStatus(rule, anchor, 110, 121 * MIN)).toMatchObject({ state: 'overdue', msLeft: -MIN })
  })

  it('applies the grace before overdue and ignores unused rules', () => {
    const rule = { everyQty: 50, graceQty: 5, everyMs: 0 }
    expect(inspectionStatus(rule, anchor, 155, 999 * MIN)).toMatchObject({ state: 'due', qtyLeft: -5, msLeft: null })
    expect(inspectionStatus(rule, anchor, 156, 0).state).toBe('overdue')
    expect(inspectionStatus({ everyMs: 60 * MIN, graceMs: 10 * MIN }, anchor, 0, 70 * MIN).state).toBe('due')
    expect(inspectionStatus({}, anchor, 999, 999 * MIN)).toMatchObject({ state: 'ok', trigger: null, ratio: 0 })
    // 產量被修正變少時不會出現負數
    expect(inspectionStatus(rule, anchor, 90, 0).sinceQty).toBe(0)
    expect(markInspected(160, 5000)).toEqual({ at: 5000, qty: 160 })
  })
})
