import { describe, expect, it } from 'vitest'
import {
  checkLiftTask,
  liftAm,
  liftCm,
  liftDm,
  liftFm,
  liftHm,
  liftingIndex,
  liftRisk,
  liftVm,
  nextLiftId,
  type LiftAssessment,
  type LiftTask,
} from '@/components/library/shared/liftingIndex'

const task: LiftTask = {
  load: 15,
  origin: { h: 40, v: 30, a: 0 },
  dest: { h: 40, v: 100, a: 30 },
  freq: 2,
  duration: 'moderate',
  coupling: 'fair',
}

describe('liftingIndex', () => {
  it('computes each multiplier and clamps outside the range', () => {
    expect([liftHm(20), liftHm(40), liftHm(70)]).toEqual([1, 0.625, 0])
    expect([liftVm(75), liftVm(30), liftVm(180)]).toEqual([1, 0.865, 0])
    expect([liftDm(10), liftDm(70), liftDm(200)]).toEqual([1, 0.884, 0])
    expect([liftAm(0), liftAm(30), liftAm(150)]).toEqual([1, 0.904, 0])
    expect([liftFm(0.1, 'short', 30), liftFm(2, 'moderate', 30), liftFm(1.5, 'long', 30), liftFm(9, 'long', 30), liftFm(9, 'long', 80), liftFm(16, 'short', 80)]).toEqual([1, 0.84, 0.65, 0, 0.15, 0])
    expect([liftCm('good', 30), liftCm('fair', 30), liftCm('fair', 80), liftCm('poor', 80)]).toEqual([1, 0.95, 1, 0.9])
  })

  it('evaluates origin and, when controlled, destination', () => {
    const r = liftingIndex(task)
    expect(r.origin).toMatchObject({ rwl: 8.77, li: 1.71, limiting: 'hm', outside: [] })
    expect(r.dest).toBeNull()
    expect(r.risk).toBe('moderate')
    const both = liftingIndex({ ...task, destControl: true })
    expect(both.dest).toMatchObject({ rwl: 8.93, li: 1.68 })
    expect(both.li).toBe(1.71)
    const far = liftingIndex({ ...task, origin: { h: 70, v: 30, a: 0 } })
    expect(far.li).toBe(Infinity)
    expect(far.origin.outside).toEqual(['hm'])
    expect(far.risk).toBe('high')
    expect([liftRisk(1), liftRisk(3), liftRisk(3.01), liftRisk(1.5, { moderate: 2, high: 4 })]).toEqual(['low', 'moderate', 'high', 'low'])
  })

  it('checks required fields and numbers assessments', () => {
    expect(checkLiftTask(' ', task)).toBe('noName')
    expect(checkLiftTask('A', { ...task, load: 0 })).toBe('noLoad')
    expect(checkLiftTask('A', { ...task, freq: 0 })).toBe('noFreq')
    expect(checkLiftTask('A', task)).toBeNull()
    const at = new Date(2026, 11, 12, 10).getTime()
    expect(nextLiftId([], at)).toBe('LI-261212-01')
    const list = [{ id: 'LI-261212-07' }, { id: 'LI-261211-09' }] as LiftAssessment[]
    expect(nextLiftId(list, at)).toBe('LI-261212-08')
  })
})
