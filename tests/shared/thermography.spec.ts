import { describe, expect, it } from 'vitest'
import {
  checkThermoReading,
  nextThermoId,
  THERMO_COMPONENTS,
  THERMO_DUE_DAYS,
  thermoClassify,
  thermoEvaluate,
  thermoLoadCorrect,
  thermoOpenFindings,
  type ThermoFinding,
} from '@/components/library/shared/thermography'

describe('thermography', () => {
  it('exports constants', () => {
    expect(THERMO_COMPONENTS).toContain('busbar')
    expect(THERMO_DUE_DAYS[1]).toBe(0)
  })

  it('classifies against similar components', () => {
    expect([0.5, 1, 3, 3.5, 15, 15.1, 40].map((d) => thermoClassify(d, 'similar'))).toEqual([0, 4, 4, 3, 3, 1, 1])
  })

  it('classifies against ambient', () => {
    expect([0.9, 5, 10, 11, 20, 21, 40, 41].map((d) => thermoClassify(d, 'ambient'))).toEqual([0, 4, 4, 3, 3, 2, 2, 1])
  })

  it('scales the rise to full load by I²', () => {
    expect(thermoLoadCorrect(5, 50)).toBe(20)
    expect(thermoLoadCorrect(5, null)).toBe(5)
    expect(thermoLoadCorrect(5, 100)).toBe(5)
    expect(thermoLoadCorrect(5, 120)).toBe(5)
  })

  it('evaluates readings with load and max temperature', () => {
    expect(thermoEvaluate({ hot: 45, ref: 40, refKind: 'similar', load: 50 })).toEqual({ delta: 5, corrected: 20, priority: 1, overMax: false, lowLoad: false })
    expect(thermoEvaluate({ hot: 45, ref: 40, refKind: 'similar', load: 30 }).lowLoad).toBe(true)
    expect(thermoEvaluate({ hot: 45, ref: 40, refKind: 'similar', load: 30 }, undefined, { lowLoad: 20 }).lowLoad).toBe(false)
    expect(thermoEvaluate({ hot: 92, ref: 90, refKind: 'similar' }, { maxTemp: 90 })).toMatchObject({ priority: 1, overMax: true })
    expect(thermoEvaluate({ hot: 30, ref: 35, refKind: 'ambient' })).toMatchObject({ delta: 0, priority: 0 })
  })

  it('checks readings', () => {
    expect(checkThermoReading({ hot: 50, ref: 30 })).toBeNull()
    expect(checkThermoReading({ hot: 50 })).toBe('noReadings')
    expect(checkThermoReading({ hot: 50, ref: 30, load: 0 })).toBe('noReadings')
    expect(checkThermoReading({ hot: 50, ref: 30, load: null })).toBeNull()
  })

  it('sorts open findings and numbers new ones', () => {
    const f = (id: string, priority: 0 | 1 | 2 | 3 | 4, dueAt?: number, resolvedAt?: number) => ({ id, priority, dueAt, resolvedAt }) as ThermoFinding
    const list = [f('TH-261218-001', 3, 30), f('TH-261218-004', 1, 5), f('TH-261218-002', 3, 10), f('TH-261218-003', 0), f('TH-261217-001', 2, 1, 2)]
    expect(thermoOpenFindings(list).map((x) => x.id)).toEqual(['TH-261218-004', 'TH-261218-002', 'TH-261218-001'])
    expect(nextThermoId(list, new Date(2026, 11, 18).getTime())).toBe('TH-261218-005')
  })
})
