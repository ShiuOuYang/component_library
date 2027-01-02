/**
 * 時間序列圖的資料整理：x 統一換成數字（時間用毫秒）、多條線對齊到同一組 x、堆疊與百分比。
 */
export type TimeSeriesX = number | string | Date;
export interface TimeSeriesPointInput {
    x: TimeSeriesX;
    y: number | null | undefined;
}
export interface TimeSeriesInput {
    name: string;
    data: readonly TimeSeriesPointInput[];
    color?: string;
}
export interface TimeSeriesPoint {
    x: number;
    y: number | null;
}
export interface TimeSeriesNormalized {
    name: string;
    color?: string;
    /** 依 x 排序；同一個 x 多筆時取最後一筆 */
    points: TimeSeriesPoint[];
    /** x → y 的查表 */
    map: Map<number, number | null>;
}
export type TimeSeriesMode = 'line' | 'area' | 'stack' | 'percent';
/** 堆疊後一條線在每個 x 的上下緣（line / area 時 y0 = 0、y1 = 原值） */
export interface TimeSeriesBand {
    name: string;
    /** 與 xs 同長；沒有值時為 null */
    y0: (number | null)[];
    y1: (number | null)[];
    /** 原始值（百分比模式時仍是原值，tooltip 用） */
    raw: (number | null)[];
}
/** x 是否為時間：任何一個是 Date 或字串 */
export declare function isTimeX(series: readonly TimeSeriesInput[]): boolean;
/** x 換成數字；無法解析時回傳 NaN */
export declare function toXNumber(x: TimeSeriesX): number;
export declare function normalizeSeries(series: readonly TimeSeriesInput[]): TimeSeriesNormalized[];
/** 所有線的 x 聯集（排序、去重） */
export declare function xUnion(series: readonly TimeSeriesNormalized[]): number[];
/**
 * 每條線在每個 x 的上下緣
 * - line / area：各自從 0 到原值
 * - stack：依序往上疊，沒有值的當 0（但 raw 仍是 null）；顯示中的線在這個 x 全都沒有值時斷開（上下緣為 null）
 * - percent：疊起來再除以該 x 的合計，0～1
 * @param hidden 隱藏的線（不畫、不算進堆疊與合計；回傳的陣列裡仍有，但全為 null）
 */
export declare function stackBands(series: readonly TimeSeriesNormalized[], xs: readonly number[], mode: TimeSeriesMode, hidden?: ReadonlySet<string>): TimeSeriesBand[];
/** 顯示中的線在每個 x 的合計（只算正值） */
export declare function xTotals(bands: readonly TimeSeriesBand[], xs: readonly number[]): number[];
/** y 範圍：涵蓋所有上下緣；line 模式不強制從 0 開始，其他模式包含 0 */
export declare function yExtent(bands: readonly TimeSeriesBand[], mode: TimeSeriesMode, extra?: readonly number[]): [number, number];
/** 有序陣列裡離 x 最近的索引 */
export declare function nearestIndex(xs: readonly number[], x: number): number;
/** 縮放範圍內的 x 索引區間（含兩端）；沒有落在範圍內時回傳 null */
export declare function zoomSlice(xs: readonly number[], domain: readonly [number, number] | null): [number, number] | null;
/**
 * 移動平均：每個點和它之前共 window 個點的平均
 * @description 自己沒有值時為 null（線照樣斷開）；開頭湊不到半個視窗時也是 null，避免一兩個點就當平均
 */
export declare function movingAverage(values: readonly (number | null)[], window: number): (number | null)[];
export interface TimeSeriesSpanStat {
    series: string;
    /** 範圍內有值的點數 */
    n: number;
    mean: number;
    min: number;
    max: number;
    /** 範圍外的平均；沒有點時為 null */
    rest: number | null;
}
/** 一段範圍內每條線的平均與範圍外的平均；範圍內沒有值的線不列 */
export declare function spanStats(xs: readonly number[], series: readonly {
    name: string;
    raw: readonly (number | null)[];
}[], span: readonly [number, number]): TimeSeriesSpanStat[];
export interface TimeSeriesLimits {
    lower?: number | null;
    upper?: number | null;
}
/** 超出界限的點，依時間排（同一時間依線的順序）；剛好等於界限不算 */
export declare function limitBreaches(series: readonly {
    raw: readonly (number | null)[];
}[], limits: TimeSeriesLimits | null): {
    series: number;
    index: number;
}[];
