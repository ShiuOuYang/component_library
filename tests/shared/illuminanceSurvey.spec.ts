import { describe, expect, it } from 'vitest'
import { checkIlSurvey, DEFAULT_IL_STANDARDS, ilEvaluate, ilStats, nextIlId, type IlSurvey } from '@/components/library/shared/illuminanceSurvey'

describe('illuminanceSurvey', () => {
  it('computes average, min, max and uniformity', () => {
    expect(ilStats([400, 500, 600])).toEqual({ avg: 500, min: 400, max: 600, uniformity: 0.8 })
    expect(ilStats([300, null, 900, -5])).toEqual({ avg: 600, min: 300, max: 900, uniformity: 0.5 })
    expect(ilStats([])).toEqual({ avg: 0, min: 0, max: 0, uniformity: 0 })
    expect(DEFAULT_IL_STANDARDS.map((s) => s.id)).toEqual(['storage', 'general', 'fine', 'precision', 'inspection'])
  })

  it('evaluates against a standard and lists low points', () => {
    expect(ilEvaluate([550, 600, 520, 580], { lux: 500, uniformity: 0.6 })).toMatchObject({ avg: 563, avgOk: true, uniformityOk: true, pass: true, low: [] })
    const r = ilEvaluate([800, 820, 250, 790], { lux: 500, uniformity: 0.6 })
    expect(r).toMatchObject({ avg: 665, uniformity: 0.38, avgOk: true, uniformityOk: false, pass: false, low: [2] })
    expect(ilEvaluate([200, 220], { lux: 300, uniformity: 0.5 })).toMatchObject({ avgOk: false, uniformityOk: true, low: [0, 1] })
  })

  it('checks a survey and numbers surveys', () => {
    const std = { id: 'fine', label: 'Fine', lux: 500, uniformity: 0.6 }
    expect(checkIlSurvey(' ', std, [1])).toBe('noArea')
    expect(checkIlSurvey('A', undefined, [1])).toBe('noStandard')
    expect(checkIlSurvey('A', std, [1, null])).toBe('incomplete')
    expect(checkIlSurvey('A', std, [])).toBe('incomplete')
    expect(checkIlSurvey('A', std, [0, 5])).toBeNull()
    const at = new Date(2026, 11, 18).getTime()
    expect(nextIlId([], at)).toBe('IL-261218-001')
    expect(nextIlId([{ id: 'IL-261218-002' } as IlSurvey], at)).toBe('IL-261218-003')
  })
})
