/**
 * 單位換算（ChptUnitInput 用，也可單獨使用）
 *
 * 每個單位定義「1 個這個單位 = factor 個基準單位（再加 offset）」：
 *   基準值 = 值 × factor + offset
 * 溫度這類有偏移的單位用 offset（°F → °C：factor 5/9、offset −32 × 5/9）。
 * 一組單位裡 factor 1、offset 0 的那個就是基準單位，v-model 一律存基準單位的值。
 */

export interface UnitDef {
  /** 單位代號（v-model:unit 的值），例如 'kg' */
  value: string
  /** 顯示文字；預設同 value */
  label?: string
  /** 1 個這個單位 = 多少基準單位 */
  factor: number
  /** 偏移（溫度） */
  offset?: number
  /** 這個單位顯示幾位小數；不設定時自動 */
  precision?: number
}

export type UnitPresetName = 'mass' | 'length' | 'temperature' | 'pressure' | 'volume' | 'time'

/** 常用單位組；基準：g、mm、°C、kPa、mL、s */
export const UNIT_PRESETS: Readonly<Record<UnitPresetName, readonly UnitDef[]>> = {
  mass: [
    { value: 'mg', factor: 0.001 },
    { value: 'g', factor: 1 },
    { value: 'kg', factor: 1000 },
    { value: 't', factor: 1e6 },
    { value: 'lb', factor: 453.59237 },
    { value: 'oz', factor: 28.349523125 },
  ],
  length: [
    { value: 'μm', factor: 0.001 },
    { value: 'mm', factor: 1 },
    { value: 'cm', factor: 10 },
    { value: 'm', factor: 1000 },
    { value: 'in', factor: 25.4 },
    { value: 'ft', factor: 304.8 },
  ],
  temperature: [
    { value: '°C', factor: 1 },
    { value: '°F', factor: 5 / 9, offset: (-32 * 5) / 9 },
    { value: 'K', factor: 1, offset: -273.15 },
  ],
  pressure: [
    { value: 'Pa', factor: 0.001 },
    { value: 'kPa', factor: 1 },
    { value: 'MPa', factor: 1000 },
    { value: 'bar', factor: 100 },
    { value: 'psi', factor: 6.894757293168 },
    { value: 'kgf/cm²', factor: 98.0665 },
  ],
  volume: [
    { value: 'mL', factor: 1 },
    { value: 'L', factor: 1000 },
    { value: 'm³', factor: 1e6 },
    { value: 'gal', factor: 3785.411784 },
  ],
  time: [
    { value: 'ms', factor: 0.001 },
    { value: 's', factor: 1 },
    { value: 'min', factor: 60 },
    { value: 'h', factor: 3600 },
  ],
}

/** 去掉浮點誤差（0.1 + 0.2 這類） */
export function cleanNumber(n: number): number {
  return Number.isFinite(n) ? Number(n.toPrecision(12)) : n
}

/** 這個單位的值 → 基準值 */
export function toBaseUnit(value: number, unit: UnitDef): number {
  return cleanNumber(value * unit.factor + (unit.offset ?? 0))
}

/** 基準值 → 這個單位的值 */
export function fromBaseUnit(base: number, unit: UnitDef): number {
  return cleanNumber((base - (unit.offset ?? 0)) / unit.factor)
}

export function resolveUnits(units: readonly UnitDef[] | UnitPresetName): readonly UnitDef[] {
  return typeof units === 'string' ? UNIT_PRESETS[units] ?? [] : units
}

/** 換算：convertUnit(1.5, 'kg', 'g', 'mass') → 1500；找不到單位時回傳 NaN */
export function convertUnit(value: number, from: string, to: string, units: readonly UnitDef[] | UnitPresetName): number {
  const list = resolveUnits(units)
  const a = list.find((u) => u.value === from)
  const b = list.find((u) => u.value === to)
  if (!a || !b) return Number.NaN
  return fromBaseUnit(toBaseUnit(value, a), b)
}

/** 一組單位的基準單位（factor 1、offset 0）；沒有時是第一個 */
export function baseUnitOf(units: readonly UnitDef[]): UnitDef | undefined {
  return units.find((u) => u.factor === 1 && !u.offset) ?? units[0]
}
