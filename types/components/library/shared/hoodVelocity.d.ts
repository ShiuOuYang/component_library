/**
 * 局部排氣裝置控制風速量測：
 * 包圍式氣罩量開口面各點風速，取最低值；外裝式氣罩量距罩口最遠作業位置的捕捉風速，亦取最低值，
 * 與法規控制風速比較（預設依有機溶劑：包圍式 0.4、側方／下方外裝式 0.5、上方外裝式 1.0 m/s）。
 * 另以平均風速 × 開口面積估算排氣量（m³/min）。
 */
export type HoodType = 'enclosing' | 'side' | 'down' | 'up';
export type HoodStandard = 'organic' | 'specificGas' | 'particulate';
export declare const HOOD_REQUIRED: Record<HoodStandard, Record<HoodType, number>>;
export interface HoodStats {
    n: number;
    avg: number;
    min: number;
    max: number;
    /** 平均風速 × 面積 × 60，m³/min；沒有面積時為 null */
    flow: number | null;
}
export type HoodRejectKind = 'noHood' | 'incomplete';
export interface HoodRecord {
    id: string;
    at: number;
    hood: string;
    type: HoodType;
    standard: HoodStandard;
    required: number;
    points: number[];
    /** 開口寬 × 高 m */
    width?: number;
    height?: number;
    avg: number;
    min: number;
    flow: number | null;
    pass: boolean;
    by?: string;
}
/** 統計；有任一點沒填（null / 負數）時為 null */
export declare function hoodStats(points: readonly (number | null | undefined)[], width?: number | null, height?: number | null): HoodStats | null;
/** 是否符合（最低風速 ≥ 控制風速） */
export declare function hoodPass(stats: HoodStats, required: number): boolean;
/** 低於控制風速的點位索引 */
export declare function hoodLowPoints(points: readonly (number | null | undefined)[], required: number): number[];
/** 記錄前檢查 */
export declare function checkHoodRecord(hood: string, points: readonly (number | null | undefined)[]): HoodRejectKind | null;
/** 下一個量測編號：HV-年月日-流水號 */
export declare function nextHoodId(records: readonly HoodRecord[], at?: number): string;
