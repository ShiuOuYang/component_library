import { describe, expect, it } from 'vitest'
import {
  checkGownStep,
  DEFAULT_GOWN_STEPS,
  findGownPerson,
  gownAverageSeconds,
  gownSecondsLeft,
  nextGownId,
  nextGownStep,
  type GownRecord,
  type GownStep,
} from '@/components/library/shared/gowningCheck'

const steps: GownStep[] = [
  { id: 'cap', label: 'Cap' },
  { id: 'wash', label: 'Wash', minSeconds: 20 },
  { id: 'suit', label: 'Suit' },
]
const T0 = new Date(2026, 11, 18, 8, 0).getTime()

describe('gowningCheck', () => {
  it('walks the steps in order', () => {
    expect(nextGownStep(steps, [])?.id).toBe('cap')
    expect(nextGownStep(steps, [{ step: 'cap', at: T0 }])?.id).toBe('wash')
    expect(nextGownStep(steps, steps.map((s) => ({ step: s.id, at: T0 })))).toBeNull()
    expect(checkGownStep(steps, [], 'wash', null, T0)).toBe('outOfOrder')
    expect(checkGownStep(steps, [], 'cap', null, T0)).toBeNull()
    expect(DEFAULT_GOWN_STEPS.map((s) => s.id)).toContain('airShower')
  })

  it('enforces the minimum time on timed steps', () => {
    const done = [{ step: 'cap', at: T0 }]
    expect(checkGownStep(steps, done, 'wash', null, T0)).toBe('notStarted')
    expect(checkGownStep(steps, done, 'wash', T0, T0 + 19_000)).toBe('tooShort')
    expect(checkGownStep(steps, done, 'wash', T0, T0 + 20_000)).toBeNull()
    expect(gownSecondsLeft(steps[1], null, T0)).toBe(20)
    expect(gownSecondsLeft(steps[1], T0, T0 + 12_400)).toBe(8)
    expect(gownSecondsLeft(steps[0], null, T0)).toBe(0)
  })

  it('finds people, averages and numbers records', () => {
    expect(findGownPerson([{ id: 'E1', name: '阿明' }], ' e1 ')?.name).toBe('阿明')
    expect(gownAverageSeconds([])).toBeNull()
    const r = (id: string, seconds: number) => ({ id, seconds }) as GownRecord
    expect(gownAverageSeconds([r('a', 100), r('b', 131)])).toBe(116)
    expect(nextGownId([], T0)).toBe('GW-261218-001')
    expect(nextGownId([r('GW-261218-011', 1)], T0)).toBe('GW-261218-012')
  })
})
