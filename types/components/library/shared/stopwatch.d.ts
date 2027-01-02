/**
 * stopwatch — 碼表的時間格式與分段統計（ChptStopwatch 用，也可單獨使用）
 */
/**
 * 毫秒 → 碼表顯示：`0:12.4`、`12:03.0`、`1:02:03.0`（一小時以上才顯示小時）。
 * precision 是秒的小數位數（0–3），無條件捨去（碼表不會先跳到下一個數字）。
 */
export declare function formatStopwatch(ms: number, precision?: number): string;
export interface LapStats {
    count: number;
    /** 總和（ms） */
    total: number;
    mean: number;
    /** 樣本標準差（n − 1）；少於 2 筆時 0 */
    stdDev: number;
    min: number;
    max: number;
    /** 超過目標的筆數（沒有目標時 0） */
    overTarget: number;
}
/** 分段統計；沒有資料時各項為 0 */
export declare function lapStats(durations: readonly number[], target?: number): LapStats;
