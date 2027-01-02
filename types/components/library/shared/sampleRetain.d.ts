/**
 * sampleRetain - 留樣登記（ChptSampleRetain 使用，也可在後端做同樣的計算）
 *
 * 每批出貨或生產時留存樣品，記錄放在哪個儲位、保存到哪一天；
 * 客訴或追溯時依批號找樣品，過了保存期限的列為待銷毀。
 * 日期一律是 YYYY-MM-DD（當地日期），比較時以天為單位。
 */
export interface RetainSample {
    id: string;
    /** 批號 */
    lot: string;
    /** 料號 */
    part?: string;
    /** 儲位 */
    location: string;
    /** 留樣日期 */
    retainedAt: string;
    /** 保存到這一天（含） */
    until: string;
    qty?: number;
    /** 登記人 */
    by?: string;
    /** 銷毀日期 */
    disposedAt?: string;
    disposedBy?: string;
}
export type RetainStatus = 'kept' | 'dueSoon' | 'due' | 'disposed';
export type RetainRejectKind = 'duplicate' | 'location';
/** ChptSampleRetain 的模式：登記、查詢、待銷毀 */
export type RetainMode = 'register' | 'lookup' | 'due';
export interface RetainSummary {
    /** 保存中（含快到期） */
    kept: number;
    dueSoon: number;
    /** 已過期待銷毀 */
    due: number;
    disposed: number;
}
/** 當地日期 YYYY-MM-DD */
export declare function toDateString(d: Date): string;
/** 日期加幾天 */
export declare function addDays(date: string, days: number): string;
/** 離保存期限還有幾天（今天到期為 0，過期為負數） */
export declare function daysLeft(sample: RetainSample, today: string): number;
/** 留樣狀態：until 當天仍算保存中，隔天起待銷毀 */
export declare function retainStatus(sample: RetainSample, today: string, dueSoonDays?: number): RetainStatus;
/** 依批號找留樣（不分大小寫，最新的在前） */
export declare function findRetained(samples: readonly RetainSample[], lot: string): RetainSample[];
/** 待銷毀（已過保存期限、尚未銷毀），最早到期的在前 */
export declare function dueForDisposal(samples: readonly RetainSample[], today: string): RetainSample[];
/**
 * 登記前的檢查
 * - duplicate：同一批已經有保存中的留樣（allowMultiple 為 true 時不檢查）
 * - location：限定儲位時，掃到的不在清單內
 */
export declare function checkRetain(samples: readonly RetainSample[], lot: string, location: string | null, rules?: {
    locations?: readonly string[] | null;
    allowMultiple?: boolean;
}): RetainRejectKind | null;
/** 統計 */
export declare function summarizeRetain(samples: readonly RetainSample[], today: string, dueSoonDays?: number): RetainSummary;
