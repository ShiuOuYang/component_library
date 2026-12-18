import { describe, expect, it } from 'vitest'
import { AIR_LEAK_DEFAULTS, airLeakCost, airLeakFlow, airLeakOf, airLeakTotals, checkAirLeak, nextAirLeakTag, type AirLeak } from '@/components/library/shared/airLeak'

const leak = (tag: string, diameter: number, fixedAt?: number): AirLeak => ({ id: tag, tag, location: tag, diameter, foundAt: 0, ...(fixedAt !== undefined ? { fixedAt } : {}) })

describe('airLeak', () => {
  it('孔口流量（臨界與次臨界）', () => {
    // 1 mm、7 bar、cd = 1 約 1.2 L/s
    expect(airLeakFlow(1, 7, 1)).toBe(74)
    expect(airLeakFlow(1, 7)).toBe(48.1)
    expect(airLeakFlow(3, 7)).toBe(433)
    expect(airLeakFlow(1, 0.5)).toBe(8.7)
    expect(airLeakFlow(0, 7)).toBe(0)
    expect(airLeakFlow(1, 0)).toBe(0)
  })

  it('換算耗電與每年成本', () => {
    expect(airLeakCost(433, AIR_LEAK_DEFAULTS)).toEqual({ flow: 433, kw: 2.81, kwh: 22516, cost: 78806 })
    expect(airLeakCost(433, { ...AIR_LEAK_DEFAULTS, price: 7 }).cost).toBe(157612)
    expect(airLeakOf({ diameter: 1, pressure: 0.5 }, AIR_LEAK_DEFAULTS).flow).toBe(8.7)
  })

  it('未修與已修合計', () => {
    expect(airLeakTotals([leak('A', 3), leak('B', 1), leak('C', 2, 1)], AIR_LEAK_DEFAULTS)).toEqual({
      open: { count: 2, flow: 481.1, kw: 3.13, kwh: 25017, cost: 87560 },
      fixed: { count: 1, flow: 192.5, kw: 1.25, kwh: 10010, cost: 35035 },
    })
    expect(airLeakTotals([], AIR_LEAK_DEFAULTS).open).toEqual({ count: 0, flow: 0, kw: 0, kwh: 0, cost: 0 })
  })

  it('輸入檢查與吊牌編號', () => {
    expect(checkAirLeak({ location: ' ', diameter: 1 })).toBe('noLocation')
    expect(checkAirLeak({ location: 'A', diameter: 0 })).toBe('noSize')
    expect(checkAirLeak({ location: 'A', diameter: null })).toBe('noSize')
    expect(checkAirLeak({ location: 'A', diameter: 1.5 })).toBeNull()
    expect(nextAirLeakTag([leak('AL-007', 1), leak('X-020', 1)])).toBe('AL-008')
    expect(nextAirLeakTag([leak('AL-007', 1), leak('X-020', 1)], 'X-')).toBe('X-021')
  })
})
