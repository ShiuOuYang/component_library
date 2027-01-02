import type { ChartDatum } from '../types/chart.types';
/** 排序方式；none 表示照傳入順序 */
export type ParetoSortOrder = 'desc' | 'asc' | 'none';
export interface ParetoOptions {
    /** 類別欄位名稱 */
    categoryField: string;
    /** 數值欄位名稱 */
    valueField: string;
    /** 排序方式 */
    sortOrder?: ParetoSortOrder;
    /**
     * 是否把累積超過門檻的尾巴合併為一筆「其他」。
     * 柏拉圖的重點是前幾項，長尾攤開只會讓 X 軸塞不下。
     */
    enableThresholdFilter?: boolean;
    /** 門檻百分比（通常是 80） */
    thresholdPercent?: number;
    /** 「其他」那一筆的類別名稱；資料裡本來就叫這個名稱的，也一起併進去放在最後 */
    otherLabel?: string;
}
/** 計算後的一筆資料：原資料加上累積值 */
export interface ParetoDatum extends ChartDatum {
    /** 累積數值 */
    cumulative: number;
    /** 累積百分比（0–100） */
    cumulativePercent: number;
    /** 是否為合併出來的「其他」 */
    isOther?: boolean;
    /** 被合併進「其他」的原始項目，供 tooltip 展開 */
    originalItems?: ChartDatum[];
}
/** 依 sortOrder 排序（不動原陣列） */
export declare function sortParetoData(data: ChartDatum[], valueField: string, sortOrder: ParetoSortOrder): ChartDatum[];
/**
 * 算出柏拉圖要畫的資料。
 *
 * 總和為 0 時回傳空陣列 —— 百分比算不出來，畫出來也沒有意義，
 * 而且可以避免除以零產生 NaN 座標。
 */
export declare function buildParetoData(data: ChartDatum[] | null | undefined, options: ParetoOptions): ParetoDatum[];
/** 選取項目的合計 */
export interface ParetoSelectionSummary {
    /** 選取的項目數（只算資料裡有的） */
    count: number;
    /** 選取項目的數值合計 */
    total: number;
    /** 占全部的比例（0～1） */
    share: number;
    /** 選取的項目，依柏拉圖順序 */
    categories: string[];
}
/** 算出選取項目的合計與占比 */
export declare function summarizeParetoSelection(rows: readonly {
    category: string;
    value: number;
}[], selected: readonly string[]): ParetoSelectionSummary;
