/**
 * 起重及高處作業風速管制：以最近 10 分鐘的平均風速判斷，
 * 平均風速達停工值（預設 10 m/s）或任一筆瞬間風速達陣風停工值（預設 15 m/s）即停止作業；
 * 觸發停工後需連續 hold 分鐘（預設 10）未再觸發才可復工。平均達注意值（預設 7 m/s）時提醒。
 * 最新一筆讀值超過 stale 分鐘（預設 15）視為沒有資料。
 */
export interface WindReading {
    id: string;
    at: number;
    /** 平均風速 m/s */
    speed: number;
    /** 瞬間風速 m/s */
    gust?: number;
    by?: string;
}
export interface WindLimits {
    caution: number;
    stop: number;
    gust: number;
    /** 平均時間窗（分鐘） */
    window: number;
    /** 停工後需維持未觸發的分鐘數 */
    hold: number;
    /** 讀值過期分鐘數 */
    stale: number;
}
export declare const WIND_LIMITS: WindLimits;
export type WindState = 'noData' | 'normal' | 'caution' | 'stop';
export type WindTrigger = 'gust' | 'average';
export interface WindStatus {
    state: WindState;
    /** 時間窗內平均 */
    avg: number | null;
    /** 時間窗內最大瞬間風速（沒有 gust 時用 speed） */
    peak: number | null;
    latest?: WindReading;
    /** 最近一次觸發停工的時間 */
    lastTrigger?: number;
    /** 最近一次停工的原因：瞬間風速或平均風速 */
    trigger?: WindTrigger;
    /** 停工時最早可復工的時間 */
    resumeAt?: number;
}
/** 某時間點的時間窗平均 */
export declare function windAverage(readings: readonly WindReading[], at: number, minutes?: number): number | null;
/** 目前狀態 */
export declare function windStatus(readings: readonly WindReading[], now: number, limits?: Partial<WindLimits>): WindStatus;
export type WindRejectKind = 'noSpeed' | 'gustBelowSpeed';
/** 新增讀值前檢查 */
export declare function checkWindReading(speed: number | null | undefined, gust?: number | null): WindRejectKind | null;
/** 下一個讀值編號：WD-年月日-流水號 */
export declare function nextWindId(readings: readonly WindReading[], at?: number): string;
