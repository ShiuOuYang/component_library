/**
 * 濾網壓差：以「乾淨時的初始壓差」到「更換壓差」為 0～100% 負載，
 * 用本次換新後的讀值做最小平方法線性迴歸推估何時達到更換壓差；壓差突然大幅下降可能是濾網破損或旁通。
 */
export interface FilterUnit {
    id: string;
    name: string;
    location?: string;
    /** 乾淨濾網的初始壓差 Pa */
    initialDp: number;
    /** 建議更換壓差 Pa */
    finalDp: number;
    /** 目前這組濾網的安裝時間 ms（沒有更換紀錄時使用） */
    installedAt?: number;
}
export interface DpReading {
    id: string;
    filterId: string;
    at: number;
    /** 壓差 Pa */
    dp: number;
    /** 這筆是更換新濾網後的第一筆讀值 */
    replaced?: boolean;
    by?: string;
}
export type FilterDpState = 'none' | 'ok' | 'watch' | 'change' | 'drop';
export interface FilterDpStatus {
    filter: FilterUnit;
    /** 本次換新後的讀值，依時間排序 */
    readings: DpReading[];
    latest?: DpReading;
    /** 負載百分比（四捨五入到整數，可超過 100） */
    load: number | null;
    state: FilterDpState;
    /** 每天上升 Pa（四捨五入到 0.1） */
    slope: number | null;
    /** 推估達到更換壓差的時間 */
    dueAt: number | null;
    installedAt?: number;
}
/** 負載百分比 */
export declare function filterLoadPct(f: Pick<FilterUnit, 'initialDp' | 'finalDp'>, dp: number): number;
/** 推估：斜率 Pa/天與達到更換壓差的時間；不上升時 dueAt 為 null */
export declare function filterForecast(f: Pick<FilterUnit, 'finalDp'>, readings: readonly {
    at: number;
    dp: number;
}[]): {
    slope: number | null;
    dueAt: number | null;
};
/** 每組濾網的狀態 */
export declare function filterDpStatus(filters: readonly FilterUnit[], readings: readonly DpReading[], opts?: {
    watchPct?: number;
    dropPct?: number;
}): FilterDpStatus[];
export type FilterDpRejectKind = 'noFilter' | 'noReading';
/** 下一個讀值編號：DP-年月日-流水號 */
export declare function nextDpReadingId(readings: readonly DpReading[], at?: number): string;
