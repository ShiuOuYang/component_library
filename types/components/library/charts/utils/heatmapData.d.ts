/**
 * 熱力圖的資料與色階（純函式）
 */
import * as d3 from 'd3';
/** 同一格有好幾列時怎麼合併；last 用最後一列 */
export type HeatmapAggregate = 'last' | 'mean' | 'sum' | 'min' | 'max' | 'count';
type Row = Record<string, any>;
/** 一格的資料 */
export interface HeatmapBucket {
    value: number | null;
    /** 落在這一格的原始資料 */
    rows: Row[];
}
/**
 * 把欄位值讀成類別字串。
 *
 * band scale 的 domain 一定是字串（d3 內部也會 String() 一次），因此這裡提早統一轉型：
 * 資料與 xDomain / yDomain 兩邊都轉，數字與字串混用時才比對得到。
 */
export declare function readCategory(row: Row, field: string): string;
/** 把欄位值讀成數值；空值與非數字都視為「沒有資料」 */
export declare function readValue(row: Row, field: string): number | null;
/** 依 x、y 分格並合併數值；鍵是 heatmapCellKey(x, y) */
export declare function bucketHeatmap(data: readonly Row[], fields: {
    x: string;
    y: string;
    value: string;
}, aggregate: HeatmapAggregate): Map<string, HeatmapBucket>;
/** 數值範圍；沒有數值時是 null，全部一樣時往兩邊各擴一成（不然色階會退化成一個點） */
export declare function heatmapExtent(values: Iterable<number | null>): [number, number] | null;
export interface HeatmapScaleOptions {
    domain: [number, number];
    /** d3 的 interpolate* 名稱；不認得時用 interpolateRdYlGn */
    scheme: string;
    /** 自訂顏色，至少兩個才有效；優先於 scheme */
    range: readonly string[] | null | undefined;
    reverse: boolean;
}
/** 色階：超出範圍的數值用兩端的顏色 */
export declare function heatmapColorScale({ domain: [min, max], scheme, range, reverse }: HeatmapScaleOptions): {
    color: (value: d3.NumberValue) => string;
    stops: {
        offset: number;
        color: string;
    }[];
};
export {};
