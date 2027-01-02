import type { ShiftDef } from './datePresets';
/**
 * 班別計算：現在是哪一班、這班幾點到幾點、已過 / 剩餘多久、生產日是哪一天、下一班是誰。
 *
 * - 班別依 start 排序；沒有 end 時延續到下一班開始（連續輪班），有 end 時下班到下一班之間是「非上班時間」
 * - 跨午夜（20:00–08:00）自動處理
 * - 生產日：夜班過了午夜仍算前一天的生產日。以 dayStart（預設最早的那一班開始時間）切日；
 *   dayNaming = 'end' 時以「這個生產日結束的那天」命名（例如 22:00 開始的大夜班算隔天）
 *
 * resolveShift(new Date(2026, 11, 8, 3, 0), [{ name: '早班', start: '08:00' }, { name: '夜班', start: '20:00' }])
 * // → 夜班，2026/12/7 20:00 – 12/8 08:00，生產日 '2026-12-07'
 */
/** 班別：在 ShiftDef（name、start）之外可指定下班時間與顏色 */
export interface ShiftSpec extends ShiftDef {
    /** 下班 'HH:mm'；不給時延續到下一班開始；早於 start 時視為隔天 */
    end?: string;
    /** 顯示用的顏色（CSS 顏色字串） */
    color?: string;
}
export interface ShiftOptions {
    /** 生產日從幾點開始 'HH:mm'，預設最早一班的開始時間 */
    dayStart?: string;
    /** 生產日以開始那天（預設）或結束那天命名 */
    dayNaming?: 'start' | 'end';
}
export interface ShiftInfo<S extends ShiftSpec = ShiftSpec> {
    shift: S;
    /** 第幾班（依開始時間排序後的索引） */
    index: number;
    /** 開始（含） */
    start: Date;
    /** 結束（不含） */
    end: Date;
    /** 生產日 'YYYY-MM-DD' */
    productionDate: string;
    /** 已過 ms */
    elapsed: number;
    /** 剩餘 ms */
    remaining: number;
    /** 0–1 */
    progress: number;
}
export interface ShiftState<S extends ShiftSpec = ShiftSpec> {
    /** 目前的班；非上班時間為 null */
    current: ShiftInfo<S> | null;
    /** 下一班（current 為 null 時就是即將開始的那一班） */
    next: {
        shift: S;
        start: Date;
        end: Date;
        productionDate: string;
    };
    /** 上一班 */
    previous: {
        shift: S;
        start: Date;
        end: Date;
        productionDate: string;
    };
    /** 距離下一班開始 ms */
    untilNext: number;
}
/** 'HH:mm' → 分鐘 */
export declare function parseShiftTime(hm: string): number;
/** 'YYYY-MM-DD'（當地時間） */
export declare const toDateKey: (d: Date) => string;
/** 現在的班別狀態 */
export declare function resolveShift<S extends ShiftSpec>(now: Date, shifts: readonly S[], options?: ShiftOptions): ShiftState<S>;
/** 某個時刻屬於哪個生產日（非上班時間算在下一班的生產日） */
export declare function productionDate(now: Date, shifts: readonly ShiftSpec[], options?: ShiftOptions): string;
/** ms → 'H:MM'（負數當 0） */
export declare function formatShiftDuration(ms: number): string;
/** Date → 'HH:mm' */
export declare const formatClock: (d: Date, seconds?: boolean) => string;
