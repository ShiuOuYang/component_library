import { describe, expect, it } from 'vitest'
import { checkPalletCarton, palletCapacity, palletLayers, palletSummary, palletWeight, type PalletCarton, type PalletRules } from '@/components/library/shared/palletBuild'

const c = (carton: string, extra: Partial<PalletCarton> = {}): PalletCarton => ({ carton, order: 'SO-1', dest: 'TPE', part: 'P-A', qty: 10, weight: 12.5, ...extra })
const rules: PalletRules = { perLayer: 4, layers: 3, sameOrder: true, sameDest: true }

describe('palletBuild', () => {
  it('computes capacity, layers and weight', () => {
    expect(palletCapacity(rules)).toBe(12)
    expect(palletLayers([1, 2, 3, 4, 5, 6], 4)).toEqual([[1, 2, 3, 4], [5, 6]])
    expect(palletWeight([c('A'), c('B', { weight: undefined }), c('C')], 20)).toBe(45)
  })

  it('tracks the current layer and fullness', () => {
    const list = (n: number) => Array.from({ length: n }, (_, i) => c(`C${i}`, { part: i < 2 ? 'P-A' : 'P-B' }))
    expect(palletSummary([], rules)).toMatchObject({ count: 0, layer: 1, inLayer: 0, full: false })
    expect(palletSummary(list(3), rules)).toMatchObject({ layer: 1, inLayer: 3 })
    expect(palletSummary(list(4), rules)).toMatchObject({ layer: 2, inLayer: 0 })
    const full = palletSummary(list(12), { ...rules, tare: 25 })
    expect(full).toMatchObject({ count: 12, capacity: 12, layer: 3, inLayer: 4, full: true, weight: 175, qty: 120 })
    expect(full.parts).toEqual([
      { part: 'P-A', cartons: 2, qty: 20 },
      { part: 'P-B', cartons: 10, qty: 100 },
    ])
  })

  it('rejects duplicates, mismatches, a full pallet and overweight', () => {
    const on = [c('A')]
    expect(checkPalletCarton(on, c('a'), rules)).toBe('duplicate')
    expect(checkPalletCarton(on, c('B', { order: 'SO-2' }), rules)).toBe('order')
    expect(checkPalletCarton(on, c('B', { order: 'SO-2' }), { ...rules, sameOrder: false })).toBeNull()
    expect(checkPalletCarton(on, c('B', { dest: 'KHH' }), rules)).toBe('dest')
    expect(checkPalletCarton(on, c('B', { part: 'P-B' }), rules)).toBeNull()
    expect(checkPalletCarton(on, c('B', { part: 'P-B' }), { ...rules, mixedParts: false })).toBe('part')
    expect(checkPalletCarton(on, c('B'), { ...rules, maxWeight: 50, tare: 25 })).toBeNull()
    expect(checkPalletCarton(on, c('B', { weight: 13 }), { ...rules, maxWeight: 50, tare: 25 })).toBe('weight')
    expect(checkPalletCarton([c('A'), c('B')], c('C'), { ...rules, perLayer: 1, layers: 2 })).toBe('full')
    expect(checkPalletCarton([], c('X', { order: 'SO-9' }), rules)).toBeNull()
  })
})
