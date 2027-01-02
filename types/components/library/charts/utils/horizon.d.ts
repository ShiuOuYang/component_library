export type HorizonTime = number | string | Date;
export interface HorizonPointInput {
    t: HorizonTime;
    v: number | null | undefined;
}
export interface HorizonSeriesInput {
    name: string;
    data: readonly HorizonPointInput[];
    /** 基準線（設定值）；不給時用圖表的 baseline */
    baseline?: number;
    unit?: string;
}
export interface HorizonPoint {
    t: number;
    v: number | null;
    /** v − baseline */
    d: number | null;
}
export interface HorizonStats {
    min: number;
    max: number;
    mean: number;
    last: number | null;
    /** 偏離基準線的最大絕對值 */
    maxAbs: number;
    /** 有效筆數 */
    n: number;
}
export interface HorizonRow {
    name: string;
    unit?: string;
    index: number;
    baseline: number;
    points: HorizonPoint[];
    stats: HorizonStats | null;
}
export declare const toTime: (t: HorizonTime) => number;
/** 整理序列：時間排序、基準線、統計；baseline 為 'mean' 時每條用自己的平均 */
export declare function horizonRows(series: readonly HorizonSeriesInput[], baseline?: number | 'mean'): HorizonRow[];
/** 所有序列的時間範圍 */
export declare function horizonExtent(rows: readonly HorizonRow[]): [number, number] | null;
/** 一層的高度（數值單位）：最大偏離 ÷ 層數；全為 0 時為 1 */
export declare function bandSize(maxAbs: number, bands: number): number;
/**
 * 某一層、某一邊（正 / 負）的填滿比例（0–1）：
 * 偏離量落在這層的部分 ÷ 層高。缺值為 null（畫成斷開）。
 */
export declare function bandFraction(d: number | null, band: number, size: number, side: 1 | -1): number | null;
/** 最接近 t 的資料點（maxGap 內；超過時為 null） */
export declare function pointAt(points: readonly HorizonPoint[], t: number, maxGap?: number): HorizonPoint | null;
/** 所有序列出現過的時間（排序、去重），鍵盤移動十字線用 */
export declare function horizonTimes(rows: readonly HorizonRow[]): number[];
/** 資料點的典型間隔（中位數），用來判斷十字線附近有沒有資料 */
export declare function typicalStep(points: readonly HorizonPoint[]): number;
export type HorizonSort = 'none' | 'name' | 'maxAbs' | 'mean' | 'last';
/** 排序：maxAbs / mean / last 由大到小（沒資料的在最後）、name 依名稱 */
export declare function sortHorizonRows(rows: readonly HorizonRow[], sort: HorizonSort): HorizonRow[];
export interface HorizonRangeStats {
    name: string;
    unit?: string;
    /** 期間內的有效筆數 */
    n: number;
    mean: number;
    /** 平均偏離（mean − baseline） */
    meanDev: number;
    /** 偏離最大的那一點（保留正負號） */
    peakDev: number;
    /** 高於 / 低於基準的點佔比（0～1） */
    above: number;
    below: number;
}
/** 一條序列在 [t0, t1] 期間的統計；期間內沒有有效值時為 null */
export declare function horizonRangeStats(row: HorizonRow, t0: number, t1: number): HorizonRangeStats | null;
export interface HorizonRangeSummary {
    from: number;
    to: number;
    /** 有資料的列，依平均偏離的絕對值由大到小 */
    rows: HorizonRangeStats[];
    /** 平均偏高最多（沒有偏高的列時 null） */
    highest: HorizonRangeStats | null;
    /** 平均偏低最多 */
    lowest: HorizonRangeStats | null;
}
/** 所有序列在 [t0, t1] 期間的統計摘要 */
export declare function summarizeHorizonRange(rows: readonly HorizonRow[], t0: number, t1: number): HorizonRangeSummary;
