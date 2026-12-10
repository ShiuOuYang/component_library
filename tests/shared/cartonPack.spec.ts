import { describe, expect, it } from 'vitest'
import { findUnitCarton, openCarton, packUnit, packedCount, type Carton } from '@/components/library/shared/cartonPack'

const newId = (i: number) => `C${String(i).padStart(3, '0')}`

describe('cartonPack', () => {
  it('opens a carton, fills it and closes when full', () => {
    let cartons: Carton[] = []
    const r1 = packUnit(cartons, 'A1', { capacity: 2, newId, now: 5 })
    expect(r1).toMatchObject({ opened: true, closed: false })
    expect(r1.cartons).toEqual([{ id: 'C001', units: ['A1'], closed: false }])
    expect(cartons).toEqual([])
    cartons = r1.cartons
    const r2 = packUnit(cartons, 'A2', { capacity: 2, newId, now: 6 })
    expect(r2).toMatchObject({ opened: false, closed: true })
    expect(r2.carton).toEqual({ id: 'C001', units: ['A1', 'A2'], closed: true, closedAt: 6 })
    expect(cartons[0].units).toEqual(['A1'])
    const r3 = packUnit(r2.cartons, 'A3', { capacity: 2, newId })
    expect(r3.carton.id).toBe('C002')
    expect(packedCount(r3.cartons)).toBe(3)
  })

  it('does not auto close when disabled', () => {
    const r = packUnit([{ id: 'C001', units: ['A1'], closed: false }], 'A2', { capacity: 2, newId, autoClose: false })
    expect(r.closed).toBe(false)
    expect(r.carton.units).toHaveLength(2)
  })

  it('finds units and the open carton', () => {
    const cartons: Carton[] = [
      { id: 'C001', units: ['A1', 'A2'], closed: true },
      { id: 'C002', units: ['A3'], closed: false },
    ]
    expect(findUnitCarton(cartons, 'A2')).toEqual({ carton: cartons[0], index: 1 })
    expect(findUnitCarton(cartons, 'Z')).toBeNull()
    expect(openCarton(cartons)?.id).toBe('C002')
    expect(openCarton([cartons[0]])).toBeNull()
  })
})
