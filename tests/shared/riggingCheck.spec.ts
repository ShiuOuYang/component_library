import { describe, expect, it } from 'vitest'
import { checkRig, nextRigId, rigAngleState, rigBearingLegs, rigCalc, type RigRecord } from '@/components/library/shared/riggingCheck'

const NOW = new Date(2026, 11, 18, 9).getTime()
const SLING = { id: 's1', name: 'Chain 2t', wll: 2000, inspectedUntil: NOW + 86_400_000 }

describe('riggingCheck', () => {
  it('classifies angles and counts bearing legs', () => {
    expect([90, 60, 50, 45, 35, 30, 29, 95].map(rigAngleState)).toEqual(['good', 'good', 'caution', 'caution', 'poor', 'poor', 'invalid', 'invalid'])
    expect([1, 2, 3, 4].map((n) => rigBearingLegs(n))).toEqual([1, 2, 2, 2])
    expect(rigBearingLegs(4, false)).toBe(4)
    expect(rigBearingLegs(9)).toBe(2)
  })

  it('calculates tension per leg from the angle factor', () => {
    expect(rigCalc({ load: 2000, legs: 2, angle: 60 })).toEqual({ bearingLegs: 2, factor: 1.15, tension: 1155, hookLoad: 2000, angleState: 'good' })
    expect(rigCalc({ load: 2000, legs: 2, angle: 30, riggingWeight: 50 })).toMatchObject({ factor: 2, tension: 2000, hookLoad: 2050, angleState: 'poor' })
    expect(rigCalc({ load: 4000, legs: 4, angle: 45 }, false)).toMatchObject({ bearingLegs: 4, tension: 1414 })
    expect(rigCalc({ load: 800, legs: 1, angle: 10 })).toMatchObject({ factor: 1, tension: 800, angleState: 'good' })
  })

  it('checks a lift against sling, inspection and crane limits', () => {
    const plan = { load: 3000, legs: 2, angle: 60 }
    expect(checkRig({ ...plan, load: 0 }, SLING)).toBe('noLoad')
    expect(checkRig(plan, undefined)).toBe('noSling')
    expect(checkRig({ ...plan, angle: 25 }, SLING, { now: NOW })).toBe('angleTooLow')
    expect(checkRig(plan, { ...SLING, inspectedUntil: NOW - 1 }, { now: NOW })).toBe('slingExpired')
    expect(checkRig({ ...plan, angle: 45 }, SLING, { now: NOW })).toBe('slingOverload')
    expect(checkRig({ ...plan, riggingWeight: 100 }, SLING, { now: NOW, craneWll: 3050 })).toBe('craneOverload')
    expect(checkRig(plan, SLING, { now: NOW, craneWll: 5000 })).toBeNull()
    expect(nextRigId([], NOW)).toBe('RG-261218-001')
    expect(nextRigId([{ id: 'RG-261218-002' } as RigRecord], NOW)).toBe('RG-261218-003')
  })
})
