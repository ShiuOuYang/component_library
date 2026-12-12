import { describe, expect, it } from 'vitest'
import {
  checkDimEntry,
  dimGirth,
  dimSummary,
  dimWeight,
  roundUpTo,
  sortDims,
  volumetricWeight,
  type DimCarrier,
  type DimPackage,
} from '@/components/library/shared/dimWeight'

const express: DimCarrier = { id: 'ex', name: '快遞', divisor: 5000, maxLength: 150, maxGirth: 300, maxWeight: 30 }
const box = { length: 60, width: 40, height: 30 }

describe('dimWeight', () => {
  it('computes volumetric weight, girth and rounding', () => {
    expect(volumetricWeight(box, 5000)).toBe(14.4)
    expect(volumetricWeight(box, 6000)).toBe(12)
    expect(sortDims({ length: 20, width: 90, height: 45 })).toEqual([90, 45, 20])
    expect(dimGirth({ length: 20, width: 90, height: 45 })).toBe(220)
    expect(roundUpTo(14.4, 0.5)).toBe(14.5)
    expect(roundUpTo(14.5, 0.5)).toBe(14.5)
    expect(roundUpTo(0.30000000000000004, 0.1)).toBe(0.3)
    expect(roundUpTo(3.21, 0)).toBe(3.21)
  })

  it('picks the chargeable weight and flags oversize', () => {
    expect(dimWeight(express, box, 8.2)).toEqual({ volumetric: 14.4, chargeable: 14.5, byVolume: true, girth: 200, flags: [] })
    expect(dimWeight(express, box, 18.3)).toMatchObject({ chargeable: 18.5, byVolume: false })
    expect(dimWeight({ ...express, roundTo: 1 }, box, 8.2).chargeable).toBe(15)
    expect(dimWeight(express, { length: 160, width: 70, height: 50 }, 35).flags).toEqual(['overLength', 'overGirth', 'overWeight'])
    expect(dimWeight({ id: 'x', name: 'x', divisor: 5000 }, { length: 300, width: 300, height: 300 }, 999).flags).toEqual([])
  })

  it('checks an entry and totals packages', () => {
    const p = (id: string, chargeable: number, flagged = false): DimPackage => ({ id, at: 0, carrier: 'ex', ...box, weight: 8, volumetric: 14.4, chargeable, ...(flagged ? { flags: ['overWeight' as const] } : {}) })
    const list = [p('CTN-1', 14.5), p('CTN-2', 31, true)]
    expect(checkDimEntry(list, ' ', box, 1, express)).toBe('noId')
    expect(checkDimEntry(list, 'ctn-1', box, 1, express)).toBe('duplicate')
    expect(checkDimEntry(list, 'CTN-3', box, 1, null)).toBe('noCarrier')
    expect(checkDimEntry(list, 'CTN-3', { ...box, height: 0 }, 1, express)).toBe('noDims')
    expect(checkDimEntry(list, 'CTN-3', box, null, express)).toBe('noWeight')
    expect(checkDimEntry(list, 'CTN-3', box, 2, express)).toBeNull()
    expect(dimSummary(list)).toEqual({ count: 2, weight: 16, volumetric: 28.8, chargeable: 45.5, oversize: 1 })
  })
})
