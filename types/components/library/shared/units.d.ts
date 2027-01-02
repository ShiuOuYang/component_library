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
    value: string;
    /** 顯示文字；預設同 value */
    label?: string;
    /** 1 個這個單位 = 多少基準單位 */
    factor: number;
    /** 偏移（溫度） */
    offset?: number;
    /** 這個單位顯示幾位小數；不設定時自動 */
    precision?: number;
}
export type UnitPresetName = 'mass' | 'length' | 'temperature' | 'pressure' | 'volume' | 'time';
/** 常用單位組；基準：g、mm、°C、kPa、mL、s */
export declare const UNIT_PRESETS: Readonly<Record<UnitPresetName, readonly UnitDef[]>>;
/** 去掉浮點誤差（0.1 + 0.2 這類） */
export declare function cleanNumber(n: number): number;
/** 這個單位的值 → 基準值 */
export declare function toBaseUnit(value: number, unit: UnitDef): number;
/** 基準值 → 這個單位的值 */
export declare function fromBaseUnit(base: number, unit: UnitDef): number;
export declare function resolveUnits(units: readonly UnitDef[] | UnitPresetName): readonly UnitDef[];
/** 換算：convertUnit(1.5, 'kg', 'g', 'mass') → 1500；找不到單位時回傳 NaN */
export declare function convertUnit(value: number, from: string, to: string, units: readonly UnitDef[] | UnitPresetName): number;
/** 一組單位的基準單位（factor 1、offset 0）；沒有時是第一個 */
export declare function baseUnitOf(units: readonly UnitDef[]): UnitDef | undefined;
