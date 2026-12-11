import { describe, expect, it } from 'vitest'
import { checkCarton, parseCartonLabel, shipmentProgress, summarizeShipment, type ShipmentLine, type ShipmentScan } from '@/components/library/shared/shipmentCheck'

const lines: ShipmentLine[] = [
  { part: 'A-100', qty: 100 },
  { part: 'B-200', qty: 50 },
]
const s = (carton: string, part: string, qty: number): ShipmentScan => ({ id: carton, carton, part, qty, at: 0 })

describe('shipmentCheck', () => {
  it('parseCartonLabel', () => {
    expect(parseCartonLabel('C1|A-100|40')).toEqual({ carton: 'C1', part: 'A-100', qty: 40 })
    expect(parseCartonLabel('C1;A-100;2.5')).toEqual({ carton: 'C1', part: 'A-100', qty: 2.5 })
    expect(parseCartonLabel('C1|A-100')).toBeNull()
    expect(parseCartonLabel('C1|A-100|0')).toBeNull()
    expect(parseCartonLabel('|A-100|5')).toBeNull()
  })

  it('progress per line: pending, partial, done, over', () => {
    const scans = [s('C1', 'a-100', 60), s('C2', 'A-100', 40), s('C3', 'B-200', 20)]
    expect(shipmentProgress(lines, scans).map((p) => [p.scanned, p.cartons, p.status])).toEqual([
      [100, 2, 'done'],
      [20, 1, 'partial'],
    ])
    expect(shipmentProgress(lines, []).map((p) => p.status)).toEqual(['pending', 'pending'])
    expect(shipmentProgress(lines, [s('C1', 'B-200', 60)])[1]!.status).toBe('over')
  })

  it('summary and complete', () => {
    expect(summarizeShipment(lines, [s('C1', 'A-100', 100)])).toEqual({ lines: 2, doneLines: 1, required: 150, scanned: 100, complete: false })
    expect(summarizeShipment(lines, [s('C1', 'A-100', 100), s('C2', 'B-200', 50)]).complete).toBe(true)
    expect(summarizeShipment([], []).complete).toBe(false)
  })

  it('checkCarton: unreadable, part, duplicate, over, allowOver', () => {
    const scans = [s('C1', 'A-100', 90)]
    expect(checkCarton(lines, scans, null)).toBe('unreadable')
    expect(checkCarton(lines, scans, { carton: 'C9', part: 'Z', qty: 1 })).toBe('part')
    expect(checkCarton(lines, scans, { carton: 'c1', part: 'B-200', qty: 1 })).toBe('duplicate')
    expect(checkCarton(lines, scans, { carton: 'C2', part: 'A-100', qty: 20 })).toBe('over')
    expect(checkCarton(lines, scans, { carton: 'C2', part: 'A-100', qty: 10 })).toBeNull()
    expect(checkCarton(lines, scans, { carton: 'C2', part: 'A-100', qty: 20 }, true)).toBeNull()
  })
})
