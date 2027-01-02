/**
 * meterReading - 抄表（ChptMeterReading 使用，也可在後端做同樣的檢查）
 *
 * 水、電、氣、壓縮空氣等錶頭逐一掃描抄讀數，和上次讀數相減得到用量；
 * 錶頭跑到最大值會歸零重來（rollover），用量異常偏高或讀數倒退時提醒。
 */
export interface Meter {
    id: string;
    name: string;
    /** 單位，例如 kWh、m³ */
    unit?: string;
    /** 位置 */
    location?: string;
    /** 上次讀數 */
    last?: number;
    /** 上次抄表時間 */
    lastAt?: number;
    /** 錶頭最大值（例如 99999）；讀數比上次小時視為歸零重來 */
    rollover?: number;
    /** 倍率（比流器 CT 倍率等），用量 = 讀數差 × 倍率 */
    multiplier?: number;
    /** 一次用量的上限，超過視為異常偏高 */
    maxUsage?: number;
}
export interface MeterReadingEntry {
    meter: string;
    at: number;
    value: number;
    /** 用量（已乘倍率） */
    usage: number;
    /** 錶頭歸零重來 */
    rolled?: boolean;
    /** 用量異常偏高 */
    high?: boolean;
    remark?: string;
    by?: string;
}
export type MeterUsageKind = 'ok' | 'first' | 'rolled' | 'high' | 'backward';
export interface MeterUsage {
    kind: MeterUsageKind;
    usage: number;
    rolled: boolean;
}
export interface MeterProgress {
    done: number;
    total: number;
    /** 用量偏高的筆數 */
    high: number;
    pending: Meter[];
    complete: boolean;
}
export type MeterRejectKind = 'unknown' | 'duplicate' | 'noValue' | 'backward';
/** 依代碼找錶（不分大小寫） */
export declare function findMeter(meters: readonly Meter[], code: string): Meter | null;
/** 這一輪這個錶的讀數 */
export declare function findMeterReading(readings: readonly MeterReadingEntry[], meter: Meter): MeterReadingEntry | null;
/** 用量：和上次讀數相減（含歸零重來）再乘倍率 */
export declare function meterUsage(meter: Meter, value: number): MeterUsage;
/** 抄表前的檢查 */
export declare function checkMeterReading(meters: readonly Meter[], readings: readonly MeterReadingEntry[], code: string, value?: number | null): MeterRejectKind | null;
/** 這一輪的進度 */
export declare function meterProgress(meters: readonly Meter[], readings: readonly MeterReadingEntry[]): MeterProgress;
/** 各單位的用量合計 */
export declare function meterUsageTotals(meters: readonly Meter[], readings: readonly MeterReadingEntry[]): Record<string, number>;
