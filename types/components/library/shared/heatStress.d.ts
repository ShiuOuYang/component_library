/**
 * 熱危害：由乾球、自然濕球、黑球溫度算出 WBGT，依工作負荷查出每小時作息。
 * 預設門檻為「高溫作業勞工作息時間標準」的 WBGT 值（°C）。
 */
export type HeatWorkload = 'light' | 'moderate' | 'heavy';
export declare const HEAT_WORKLOADS: readonly HeatWorkload[];
export interface HeatLimitRow {
    /** 每小時作業時間比例（%） */
    work: number;
    /** 各工作負荷可以採用這個作息的 WBGT 上限（含） */
    limits: Record<HeatWorkload, number>;
}
/** 由寬到嚴：連續作業、75%、50%、25% */
export declare const DEFAULT_HEAT_LIMITS: readonly HeatLimitRow[];
export interface HeatInput {
    /** 乾球溫度 */
    dry?: number | null;
    /** 自然濕球溫度 */
    wet?: number | null;
    /** 黑球溫度 */
    globe?: number | null;
    /** 戶外有日曬 */
    sun?: boolean;
}
export type HeatLevel = 'ok' | 'regime' | 'stop';
export interface HeatRegime {
    level: HeatLevel;
    /** 每小時作業分鐘 */
    workMinutes: number;
    /** 每小時休息分鐘 */
    restMinutes: number;
}
export interface HeatReading {
    id: string;
    at: number;
    area: string;
    workload: HeatWorkload;
    dry: number;
    wet: number;
    globe: number;
    sun: boolean;
    wbgt: number;
    level: HeatLevel;
    workMinutes: number;
    by?: string;
}
export type HeatRejectKind = 'noArea' | 'noValue' | 'wetAboveDry';
/** WBGT：有日曬 0.7 濕球 + 0.2 黑球 + 0.1 乾球；室內或無日曬 0.7 濕球 + 0.3 黑球 */
export declare function wbgt(input: HeatInput): number | null;
/** 依 WBGT 與工作負荷查作息；超過最嚴的上限就要停止作業 */
export declare function heatRegime(value: number, workload: HeatWorkload, limits?: readonly HeatLimitRow[]): HeatRegime;
/** 記錄前檢查 */
export declare function checkHeatReading(area: string, input: HeatInput): HeatRejectKind | null;
/** 各區域最新一筆（依時間由新到舊） */
export declare function latestHeatByArea(readings: readonly HeatReading[]): HeatReading[];
/** 下一個量測編號：HS-年月日-流水號 */
export declare function nextHeatId(readings: readonly HeatReading[], at?: number): string;
