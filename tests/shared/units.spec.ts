import { describe, expect, it } from 'vitest'
import { UNIT_PRESETS, baseUnitOf, convertUnit, fromBaseUnit, toBaseUnit } from '@/components/library/shared/units'

describe('units', () => {
  it('換算：重量、長度、壓力；沒有浮點誤差', () => {
    expect(convertUnit(1.5, 'kg', 'g', 'mass')).toBe(1500)
    expect(convertUnit(1, 'lb', 'kg', 'mass')).toBe(0.45359237)
    expect(convertUnit(0.1, 'm', 'mm', 'length')).toBe(100)
    expect(convertUnit(3, 'cm', 'in', 'length')).toBeCloseTo(1.1811, 4)
    expect(convertUnit(1, 'bar', 'kPa', 'pressure')).toBe(100)
    expect(convertUnit(0.1 + 0.2, 'g', 'g', 'mass')).toBe(0.3)
  })

  it('溫度有偏移：°C ↔ °F ↔ K', () => {
    expect(convertUnit(100, '°C', '°F', 'temperature')).toBe(212)
    expect(convertUnit(-40, '°F', '°C', 'temperature')).toBe(-40)
    expect(convertUnit(0, 'K', '°C', 'temperature')).toBe(-273.15)
    expect(convertUnit(21, '°C', '°F', 'temperature')).toBe(69.8)
  })

  it('基準單位；找不到單位時 NaN；往返不變', () => {
    expect(baseUnitOf(UNIT_PRESETS.temperature)?.value).toBe('°C')
    expect(baseUnitOf(UNIT_PRESETS.pressure)?.value).toBe('kPa')
    expect(convertUnit(1, 'kg', 'xx', 'mass')).toBeNaN()
    for (const u of UNIT_PRESETS.length) expect(toBaseUnit(fromBaseUnit(123.4, u), u)).toBe(123.4)
  })
})
