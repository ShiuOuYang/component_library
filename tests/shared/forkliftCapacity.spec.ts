import { describe, expect, it } from 'vitest'
import { checkFlLift, flBaseLoad, flCapacity, nextFlId, type FlRecord, type FlTruck } from '@/components/library/shared/forkliftCapacity'

const TRUCK: FlTruck = {
  id: 'f1',
  name: 'FD25',
  ratedLoad: 2500,
  ratedCenter: 500,
  axleToFace: 400,
  derate: [
    { height: 3000, load: 2500 },
    { height: 4500, load: 2200 },
  ],
  attachments: [{ id: 'ss', name: 'Side shift', weight: 150, centerShift: 100 }],
}

describe('forkliftCapacity', () => {
  it('derates by lift height', () => {
    expect(flBaseLoad(TRUCK, 0)).toBe(2500)
    expect(flBaseLoad(TRUCK, 3000)).toBe(2500)
    expect(flBaseLoad(TRUCK, 3500)).toBe(2200)
    expect(flBaseLoad(TRUCK, 5000)).toBe(0)
    expect(flBaseLoad({ id: 'x', name: 'x', ratedLoad: 1800 }, 9000)).toBe(1800)
  })

  it('reduces capacity when the load centre moves out', () => {
    expect(flCapacity(TRUCK, { weight: 2000, center: 500 })).toEqual({ base: 2500, center: 500, capacity: 2500, utilization: 0.8, tooHigh: false })
    expect(flCapacity(TRUCK, { weight: 2000, center: 600 })).toMatchObject({ capacity: 2250, utilization: 0.889 })
    expect(flCapacity({ ...TRUCK, axleToFace: undefined }, { weight: 0, center: 600 }).capacity).toBe(2083)
    expect(flCapacity(TRUCK, { weight: 1500, center: 700, attachment: 'ss' })).toMatchObject({ center: 800, capacity: 1725 })
    expect(flCapacity(TRUCK, { weight: 100, center: 400, height: 6000 })).toMatchObject({ capacity: 0, tooHigh: true })
  })

  it('checks a lift and numbers records', () => {
    expect(checkFlLift(undefined, { weight: 1, center: 500 })).toBe('noTruck')
    expect(checkFlLift(TRUCK, { weight: 0, center: 500 })).toBe('noWeight')
    expect(checkFlLift(TRUCK, { weight: 100, center: 0 })).toBe('noCenter')
    expect(checkFlLift(TRUCK, { weight: 100, center: 500, height: 5000 })).toBe('tooHigh')
    expect(checkFlLift(TRUCK, { weight: 2300, center: 600 })).toBe('overload')
    expect(checkFlLift(TRUCK, { weight: 2200, center: 600 })).toBeNull()
    const at = new Date(2026, 11, 18).getTime()
    expect(nextFlId([], at)).toBe('FL-261218-001')
    expect(nextFlId([{ id: 'FL-261218-009' } as FlRecord], at)).toBe('FL-261218-010')
  })
})
