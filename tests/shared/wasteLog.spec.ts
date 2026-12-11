import { describe, expect, it } from 'vitest'
import {
  checkWasteEntry,
  findWasteCategory,
  wasteGrandTotal,
  wasteMonth,
  wasteTotals,
  type WasteCategory,
  type WasteEntry,
} from '@/components/library/shared/wasteLog'

const cats: WasteCategory[] = [
  { code: 'PAPER', name: '紙類', limit: 100 },
  { code: 'SOLVENT', name: '廢溶劑', hazardous: true, limit: 20 },
]
const NOV = new Date(2026, 10, 30, 23, 0).getTime()
const DEC = new Date(2026, 11, 1, 1, 0).getTime()
const e = (category: string, weight: number, at = DEC, manifest?: string): WasteEntry => ({ id: `${category}${weight}`, category, weight, at, ...(manifest ? { manifest } : {}) })

describe('wasteLog', () => {
  it('finds categories and month keys', () => {
    expect(findWasteCategory(cats, ' solvent ')?.name).toBe('廢溶劑')
    expect(findWasteCategory(cats, 'X')).toBeNull()
    expect(wasteMonth(NOV)).toBe('2026-11')
    expect(wasteMonth(DEC)).toBe('2026-12')
  })

  it('totals by month against limits', () => {
    const list = [e('PAPER', 60.5), e('paper', 50), e('SOLVENT', 5, DEC, 'M-000001'), e('PAPER', 30, NOV)]
    const dec = wasteTotals(cats, list, '2026-12')
    expect(dec[0]).toMatchObject({ weight: 110.5, count: 2, over: true })
    expect(dec[0].ratio).toBeCloseTo(1.105)
    expect(dec[1]).toMatchObject({ weight: 5, count: 1, over: false, ratio: 0.25 })
    expect(wasteTotals(cats, list)[0].weight).toBe(140.5)
    expect(wasteTotals([{ code: 'A', name: 'A' }], [e('A', 3)])[0].ratio).toBeNull()
    expect(wasteGrandTotal(list, '2026-11')).toBe(30)
    expect(wasteGrandTotal(list)).toBe(145.5)
  })

  it('requires a valid, unused manifest for hazardous waste', () => {
    const [paper, solvent] = cats
    const list = [e('SOLVENT', 5, DEC, 'M-000001')]
    expect(checkWasteEntry(null, 1, '')).toBe('noCategory')
    expect(checkWasteEntry(paper, 0, '')).toBe('noWeight')
    expect(checkWasteEntry(paper, null, '')).toBe('noWeight')
    expect(checkWasteEntry(paper, 3, undefined)).toBeNull()
    expect(checkWasteEntry(solvent, 3, ' ')).toBe('needManifest')
    expect(checkWasteEntry(solvent, 3, 'AB')).toBe('badManifest')
    expect(checkWasteEntry(solvent, 3, 'm-000001', list)).toBe('duplicateManifest')
    expect(checkWasteEntry(solvent, 3, 'M-000002', list)).toBeNull()
    expect(checkWasteEntry(solvent, 3, 'AB', list, /^AB$/)).toBeNull()
  })
})
