import { describe, expect, it } from 'vitest'
import {
  checkInsulationReadings,
  insulationEvaluate,
  insulationMinIr,
  insulationTempFactor,
  insulationTestVoltage,
  latestInsulationRecords,
  nextInsulationId,
  WINDING_TYPES,
  type InsulationEquipment,
  type InsulationRecord,
} from '@/components/library/shared/insulation'

const MOTOR: InsulationEquipment = { id: 'm1', name: 'M1', ratedVoltage: 6600, winding: 'form' }
const LV: InsulationEquipment = { id: 'm2', name: 'M2', ratedVoltage: 480, winding: 'random' }

describe('insulation', () => {
  it('corrects to 40°C by halving every 10°C', () => {
    expect(insulationTempFactor(40)).toBe(1)
    expect(insulationTempFactor(20)).toBe(0.25)
    expect(insulationTempFactor(50)).toBe(2)
  })

  it('picks the minimum resistance by winding type', () => {
    expect(WINDING_TYPES).toEqual(['random', 'form', 'legacy'])
    expect(insulationMinIr(LV)).toBe(5)
    expect(insulationMinIr(MOTOR)).toBe(100)
    expect(insulationMinIr({ ratedVoltage: 690, winding: 'form' })).toBe(5)
    expect(insulationMinIr({ ratedVoltage: 6600, winding: 'legacy' })).toBe(7.6)
    expect(insulationMinIr({ ratedVoltage: 480, winding: 'random', minIr: 50 })).toBe(50)
  })

  it('recommends a test voltage', () => {
    expect(insulationTestVoltage(480)).toEqual([500, 500])
    expect(insulationTestVoltage(2300)).toEqual([500, 1000])
    expect(insulationTestVoltage(4160)).toEqual([1000, 2500])
    expect(insulationTestVoltage(6600)).toEqual([2500, 5000])
    expect(insulationTestVoltage(13800)).toEqual([5000, 10000])
  })

  it('passes a good winding and computes the indices', () => {
    const e = insulationEvaluate({ temp: 20, r30: 320, r1: 400, r10: 1000 }, MOTOR)
    expect(e).toMatchObject({ r1c: 100, minIr: 100, pi: 2.5, dar: 1.25, piApplicable: true, drop: null, verdict: 'pass', reasons: [] })
  })

  it('fails low resistance or low PI', () => {
    expect(insulationEvaluate({ temp: 20, r1: 300, r10: 900 }, MOTOR).reasons).toEqual(['lowIr'])
    const e = insulationEvaluate({ temp: 40, r1: 1000, r10: 1500 }, MOTOR)
    expect(e.reasons).toEqual(['lowPi'])
    expect(e.verdict).toBe('fail')
    expect(insulationEvaluate({ temp: 40, r1: 1000, r10: 1500 }, MOTOR, { piMin: 1.5 }).verdict).toBe('pass')
  })

  it('skips PI above 5000 MΩ', () => {
    const e = insulationEvaluate({ temp: 40, r1: 6000, r10: 6600 }, MOTOR)
    expect(e.piApplicable).toBe(false)
    expect(e.verdict).toBe('pass')
  })

  it('falls back to DAR without a 10-minute reading', () => {
    expect(insulationEvaluate({ temp: 40, r30: 100, r1: 110 }, LV)).toMatchObject({ dar: 1.1, verdict: 'caution', reasons: ['questionableDar'] })
    expect(insulationEvaluate({ temp: 40, r30: 100, r1: 90 }, LV)).toMatchObject({ verdict: 'fail', reasons: ['lowDar'] })
    expect(insulationEvaluate({ temp: 40, r1: 90 }, LV)).toMatchObject({ verdict: 'pass', reasons: ['noIndex'] })
  })

  it('flags a large drop since the last test', () => {
    const e = insulationEvaluate({ temp: 40, r1: 100, r10: 300 }, LV, { previous: 400 })
    expect(e).toMatchObject({ drop: 75, verdict: 'caution', reasons: ['drop'] })
    expect(insulationEvaluate({ temp: 40, r1: 500, r10: 1500 }, LV, { previous: 400 }).drop).toBe(0)
    expect(insulationEvaluate({ temp: 40, r1: 100, r10: 300 }, LV, { previous: 400, dropLimit: 80 }).verdict).toBe('pass')
  })

  it('checks readings', () => {
    expect(checkInsulationReadings({ temp: 25, r1: 100 })).toBeNull()
    expect(checkInsulationReadings({ r1: 100 })).toBe('noReadings')
    expect(checkInsulationReadings({ temp: 25, r1: null })).toBe('noReadings')
    expect(checkInsulationReadings({ temp: 25, r1: 100, r30: -1 })).toBe('noReadings')
    expect(checkInsulationReadings({ temp: 25, r1: 100, r10: null })).toBeNull()
  })

  it('numbers records and finds the latest', () => {
    const at = new Date(2026, 11, 18, 9).getTime()
    const rec = (id: string, equipmentId: string, t: number) => ({ id, equipmentId, at: t }) as InsulationRecord
    const list = [rec('IR-261218-002', 'm1', at), rec('IR-261218-001', 'm1', at + 5), rec('IR-261217-009', 'm2', at - 1)]
    expect(nextInsulationId(list, at)).toBe('IR-261218-003')
    expect(nextInsulationId([], at)).toBe('IR-261218-001')
    const m = latestInsulationRecords(list)
    expect(m.get('m1')?.id).toBe('IR-261218-001')
    expect(m.get('m2')?.id).toBe('IR-261217-009')
  })
})
