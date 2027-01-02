/**
 * period（CHPT 主題） - 日 / 週 / 月 / 季 / 年的期間計算
 *
 * 給 ChptPeriodPicker 與報表查詢用：
 * ```ts
 * periodRange(new Date(2026, 11, 6), 'week')   // { start: 12/1 00:00, end: 12/7 23:59:59.999 }
 * shiftPeriod(new Date(2026, 11, 6), 'month', -1) // 2026/11/1
 * weekNumber(new Date(2026, 11, 6))             // { year: 2026, week: 49 }（ISO 8601）
 * ```
 * 一律用本地時間；end 是該期間最後一毫秒（含），查詢條件用 `<= end`，或用 `nextStart` 寫成 `< nextStart`。
 */
export type PeriodUnit = 'day' | 'week' | 'month' | 'quarter' | 'year';
export declare const PERIOD_UNITS: readonly PeriodUnit[];
export interface PeriodRange {
    unit: PeriodUnit;
    /** 期間第一天 00:00 */
    start: Date;
    /** 期間最後一毫秒 */
    end: Date;
    /** 下一期的開始（不含），寫 `< nextStart` 的查詢用 */
    nextStart: Date;
}
export interface PeriodOptions {
    /** 一週從星期幾開始（0 = 週日，1 = 週一），預設 1 */
    weekStartsOn?: number;
}
/** 期間的開始 */
export declare function periodStart(date: Date, unit: PeriodUnit, options?: PeriodOptions): Date;
/** 往前 / 往後 n 期（回傳該期的開始）；月、季、年以期間開始計算，不會遇到 1/31 + 1 個月跳到 3 月的問題 */
export declare function shiftPeriod(date: Date, unit: PeriodUnit, n: number, options?: PeriodOptions): Date;
/** 包含 date 的期間 */
export declare function periodRange(date: Date, unit: PeriodUnit, options?: PeriodOptions): PeriodRange;
/** 兩個日期是否在同一期 */
export declare function isSamePeriod(a: Date, b: Date, unit: PeriodUnit, options?: PeriodOptions): boolean;
/**
 * 週次
 * - 週一開始（預設）：ISO 8601，第 1 週是含有當年第一個星期四的那週，年份可能與日期不同（12/29 可能是隔年第 1 週）
 * - 其他：含有 1/1 的那週是第 1 週
 */
export declare function weekNumber(date: Date, options?: PeriodOptions): {
    year: number;
    week: number;
};
/** 季（1–4） */
export declare function quarterOf(date: Date): number;
