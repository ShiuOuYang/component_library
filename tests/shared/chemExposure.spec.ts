import { describe, expect, it } from 'vitest'
import { chemLevel, chemMixture, chemResult, checkChemSample, nextChemId, type ChemLimit, type ChemSample } from '@/components/library/shared/chemExposure'

const TOL: ChemLimit = { id: 'tol', name: 'Toluene', pel: 100, stel: 125 }
const FA: ChemLimit = { id: 'fa', name: 'Formaldehyde', pel: 1, ceiling: 2 }
let n = 0
const s = (chemical: string, conc: number, minutes: number): ChemSample => ({ id: `S${++n}`, chemical, conc, minutes, at: 0 })

describe('chemExposure', () => {
  it('8 小時時量平均 = Σ(C × T) ÷ 480，未採樣時間為 0', () => {
    const r = chemResult(TOL, [s('tol', 80, 240), s('tol', 40, 120), s('fa', 9, 60)])
    expect(r?.twa).toBe(50)
    expect(r?.ratio).toBe(0.5)
    expect(r?.minutes).toBe(360)
    expect(r?.level).toBe('action')
    expect(chemResult(FA, [s('tol', 1, 1)])).toBeNull()
  })
  it('15 分鐘以內的採樣對照 STEL', () => {
    const r = chemResult(TOL, [s('tol', 20, 465), s('tol', 130, 15)])
    expect(r?.peak).toBe(130)
    expect(r?.stelOver).toBe(true)
    expect(r?.level).toBe('over')
    expect(chemResult(TOL, [s('tol', 130, 16)])?.peak).toBeNull()
  })
  it('任何一筆超過 Ceiling 即超標', () => {
    const r = chemResult(FA, [s('fa', 2.5, 30)])
    expect(r?.ratio).toBeCloseTo(0.156, 3)
    expect(r?.ceilingOver).toBe(true)
    expect(r?.level).toBe('over')
  })
  it('等級與相加效應', () => {
    expect(chemLevel(0.49)).toBe('ok')
    expect(chemLevel(0.5)).toBe('action')
    expect(chemLevel(1)).toBe('action')
    expect(chemLevel(1.01)).toBe('over')
    expect(chemLevel(0.3, false, false, 0.3)).toBe('action')
    expect(chemLevel(0.3, true)).toBe('over')
    const rs = [chemResult(TOL, [s('tol', 60, 480)]), chemResult(FA, [s('fa', 0.6, 480)])].filter((r) => r !== null)
    expect(chemMixture(rs)).toBeCloseTo(1.2)
  })
  it('新增前檢查', () => {
    expect(checkChemSample(undefined, 1, 1, [])).toBe('noChemical')
    expect(checkChemSample(TOL, null, 1, [])).toBe('noConc')
    expect(checkChemSample(TOL, -1, 1, [])).toBe('noConc')
    expect(checkChemSample(TOL, 0, 0, [])).toBe('noMinutes')
    expect(checkChemSample(TOL, 5, 61, [s('tol', 1, 420)])).toBe('overShift')
    expect(checkChemSample(TOL, 5, 60, [s('tol', 1, 420), s('fa', 1, 480)])).toBeNull()
  })
  it('編號依日期流水', () => {
    const at = new Date(2026, 11, 18).getTime()
    expect(nextChemId([], at)).toBe('CE-261218-001')
    expect(nextChemId([{ ...s('tol', 1, 1), id: 'CE-261218-007' }], at)).toBe('CE-261218-008')
  })
})
