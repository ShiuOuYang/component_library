/**
 * 緊急洗眼器／沖淋設備每週檢查（參考 ANSI Z358.1）：
 * 每週啟動一次讓水流到清澈；水溫應為微溫 16–38 °C；洗眼器流量至少 1.5 L/min、沖淋至少 75.7 L/min；
 * 通道無阻擋、標示清楚、防塵蓋在位、無滲漏。超過檢查週期未檢查即逾期。
 */
export type EwKind = 'eyewash' | 'shower' | 'combo';
export declare const EW_ITEMS: readonly ["activated", "clearWater", "unobstructed", "signage", "covers", "noLeak"];
export type EwItem = (typeof EW_ITEMS)[number];
export interface EwStation {
    id: string;
    name: string;
    kind: EwKind;
    location?: string;
}
export interface EwRecord {
    id: string;
    at: number;
    station: string;
    /** 未通過的項目 */
    failed: EwItem[];
    temp?: number;
    flow?: number;
    pass: boolean;
    note?: string;
    by?: string;
}
export type EwStatus = 'never' | 'ok' | 'dueSoon' | 'overdue' | 'failed';
export type EwMeasureIssue = 'tooCold' | 'tooHot' | 'lowFlow';
export type EwRejectKind = 'noStation' | 'unchecked';
export declare const EW_TEMP: {
    readonly min: 16;
    readonly max: 38;
};
/** 最低流量 L/min；combo 以沖淋為準 */
export declare const EW_MIN_FLOW: Record<EwKind, number>;
/** 量測值的問題 */
export declare function ewMeasureIssues(kind: EwKind, temp?: number | null, flow?: number | null): EwMeasureIssue[];
/** 某站最新一筆紀錄 */
export declare function ewLatest(records: readonly EwRecord[], station: string): EwRecord | undefined;
/** 某站狀態；dueSoon 為到期前一天內 */
export declare function ewStatus(records: readonly EwRecord[], station: string, now: number, intervalDays?: number): {
    status: EwStatus;
    latest?: EwRecord;
    due?: number;
};
/** 記錄前檢查：每個項目都要勾選通過或不通過 */
export declare function checkEwRecord(station: EwStation | undefined, marks: Partial<Record<EwItem, boolean>>): EwRejectKind | null;
/** 下一個檢查編號：EW-年月日-流水號 */
export declare function nextEwId(records: readonly EwRecord[], at?: number): string;
