import { describe, expect, it } from 'vitest'
import {
  checkChemPlacement,
  checkChemRemoval,
  chemCabinetLoad,
  chemConflicts,
  chemOnHand,
  findChemical,
  nextChemStockId,
  suggestChemCabinets,
  type ChemCabinet,
  type ChemStock,
  type Chemical,
} from '@/components/library/shared/chemStorage'

const catalog: Chemical[] = [
  { id: 'IPA', name: '異丙醇', classes: ['flammable'], volume: 4 },
  { id: 'H2O2', name: '過氧化氫', classes: ['oxidizer'], volume: 1 },
  { id: 'HCL', name: '鹽酸', classes: ['acid', 'toxic'], volume: 2.5 },
  { id: 'NAOH', name: '氫氧化鈉溶液', classes: ['base'], volume: 2 },
]
const cabinets: ChemCabinet[] = [
  { id: 'F1', name: '易燃品櫃', allow: ['flammable'], capacity: 20 },
  { id: 'C1', name: '腐蝕品櫃', capacity: 10 },
]
const st = (chemical: string, cabinet: string, qty: number, id = 'x'): ChemStock => ({ id, chemical, cabinet, qty, at: 0 })
const chem = (id: string) => findChemical(catalog, id) as Chemical

describe('chemStorage', () => {
  it('finds conflicts using net quantities', () => {
    expect(findChemical(catalog, ' hcl ')?.name).toBe('鹽酸')
    const stock = [st('NAOH', 'C1', 2), st('H2O2', 'C1', 1), st('H2O2', 'C1', -1)]
    expect(chemOnHand(stock, 'C1')).toEqual([{ chemical: 'NAOH', qty: 2 }])
    expect(chemConflicts(chem('HCL'), 'C1', stock, catalog)).toEqual([{ chemical: 'NAOH', pair: ['acid', 'base'] }])
    expect(chemConflicts(chem('IPA'), 'C1', stock, catalog)).toEqual([])
    expect(chemCabinetLoad('C1', stock, catalog)).toBe(4)
  })

  it('checks placement in order', () => {
    const stock = [st('NAOH', 'C1', 2)]
    expect(checkChemPlacement(null, cabinets[1], 1, stock, catalog)).toBe('unknownChem')
    expect(checkChemPlacement(chem('IPA'), null, 1, stock, catalog)).toBe('noCabinet')
    expect(checkChemPlacement(chem('IPA'), cabinets[0], 0, stock, catalog)).toBe('noQty')
    expect(checkChemPlacement(chem('HCL'), cabinets[0], 1, stock, catalog)).toBe('notAllowed')
    expect(checkChemPlacement(chem('HCL'), cabinets[1], 1, stock, catalog)).toBe('incompatible')
    expect(checkChemPlacement(chem('IPA'), cabinets[1], 2, stock, catalog)).toBe('overCapacity')
    expect(checkChemPlacement(chem('IPA'), cabinets[0], 5, stock, catalog)).toBeNull()
    expect(checkChemPlacement(chem('HCL'), cabinets[1], 1, stock, catalog, [])).toBeNull()
    expect(suggestChemCabinets(chem('H2O2'), 1, cabinets, stock, catalog)).toEqual(['C1'])
    expect(suggestChemCabinets(chem('IPA'), 2, cabinets, stock, catalog)).toEqual(['F1'])
    expect(suggestChemCabinets(chem('IPA'), 1, [cabinets[1], cabinets[0]], [], catalog)).toEqual(['F1', 'C1'])
  })

  it('checks removal and numbers entries', () => {
    const stock = [st('IPA', 'F1', 3)]
    expect(checkChemRemoval(chem('IPA'), cabinets[0], 4, stock)).toBe('notStored')
    expect(checkChemRemoval(chem('IPA'), cabinets[0], 3, stock)).toBeNull()
    const at = new Date(2026, 11, 12, 9, 0).getTime()
    expect(nextChemStockId([], at)).toBe('CS-261212-001')
    expect(nextChemStockId([st('IPA', 'F1', 1, 'CS-261212-009')], at)).toBe('CS-261212-010')
  })
})
