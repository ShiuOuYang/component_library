/**
 * 壓縮空氣洩漏成本：以等效孔徑與管路壓力估算洩漏的自由空氣量，再換算空壓機耗電與每年成本。
 * 流量用理想氣體孔口公式（20 °C、1 atm 自由空氣），流量係數 cd 預設 0.65；
 * 耗電 = 流量 m³/min × 比功率 kW/(m³/min)，每年成本 = 耗電 × 年運轉時數 × 電價。
 */
export interface AirLeakSettings {
    /** 管路壓力 bar（錶壓） */
    pressure: number;
    /** 空壓機比功率 kW/(m³/min) */
    specificPower: number;
    /** 年運轉時數 */
    hours: number;
    /** 電價（每 kWh） */
    price: number;
    /** 孔口流量係數 */
    cd?: number;
}
export declare const AIR_LEAK_DEFAULTS: AirLeakSettings;
export interface AirLeak {
    id: string;
    /** 吊牌編號 */
    tag: string;
    location: string;
    /** 等效孔徑 mm */
    diameter: number;
    /** 該處壓力 bar（未填用設定值） */
    pressure?: number;
    foundAt: number;
    fixedAt?: number;
    by?: string;
}
/** 洩漏流量（自由空氣 L/min），四捨五入到 0.1 */
export declare function airLeakFlow(diameter: number, pressureBarG: number, cd?: number): number;
export interface AirLeakCost {
    /** 流量 L/min */
    flow: number;
    /** 耗電 kW */
    kw: number;
    /** 每年耗電 kWh */
    kwh: number;
    /** 每年成本 */
    cost: number;
}
/** 由流量換算耗電與成本 */
export declare function airLeakCost(flow: number, s: AirLeakSettings): AirLeakCost;
/** 單一洩漏的成本 */
export declare function airLeakOf(leak: Pick<AirLeak, 'diameter' | 'pressure'>, s: AirLeakSettings): AirLeakCost;
export interface AirLeakTotals {
    open: AirLeakCost & {
        count: number;
    };
    fixed: AirLeakCost & {
        count: number;
    };
}
/** 未修與已修的合計 */
export declare function airLeakTotals(leaks: readonly AirLeak[], s: AirLeakSettings): AirLeakTotals;
export type AirLeakRejectKind = 'noLocation' | 'noSize' | 'notFound' | 'alreadyFixed';
/** 新增前檢查 */
export declare function checkAirLeak(input: {
    location?: string;
    diameter?: number | null;
}): 'noLocation' | 'noSize' | null;
/** 下一個吊牌編號：AL-流水號 */
export declare function nextAirLeakTag(leaks: readonly AirLeak[], prefix?: string): string;
