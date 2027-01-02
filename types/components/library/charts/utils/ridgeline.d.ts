/**
 * 山脊圖（RidgelineChart）的計算：每組的統計、在共用 X 格點上的核密度、排序、規格外比例。
 * 四分位數與 Silverman 頻寬沿用箱型圖（boxPlot.ts）。
 */
import { type BoxStats, type QuartileMethod } from './boxPlot';
export interface RidgelineSeries {
    name: string;
    values: readonly (number | null | undefined)[];
    color?: string;
}
export interface RidgelineSpec {
    lsl?: number | null;
    usl?: number | null;
    target?: number | null;
}
export type RidgelineSort = 'none' | 'median' | 'mean' | 'sd' | 'name';
export interface RidgelineGroup {
    name: string;
    color?: string;
    /** 原本的位置 */
    index: number;
    /** 由小到大排序的有效數值 */
    sorted: number[];
    stats: BoxStats | null;
    bandwidth: number;
    /** 與格點對應的密度 */
    density: number[];
    /** 密度最大值 */
    peak: number;
    /** 低於 LSL / 高於 USL 的比例（沒有規格時為 null） */
    belowLsl: number | null;
    aboveUsl: number | null;
}
/** 有效數值（濾掉 null、NaN、Infinity）並排序 */
export declare function cleanValues(values: readonly (number | null | undefined)[]): number[];
/** 頻寬：數字直接用；silverman / scott 依資料；資料全相同時退回範圍的 1/20（再不行用 1） */
export declare function ridgeBandwidth(stats: BoxStats | null, method: number | 'silverman' | 'scott', fallbackSpan: number): number;
/** 在等距格點上的高斯核密度（只加總 4 個頻寬以內的資料） */
export declare function densityOnGrid(sorted: readonly number[], bandwidth: number, grid: readonly number[]): number[];
/** 從 lo 到 hi 的 count 個等距點 */
export declare function linearGrid(lo: number, hi: number, count: number): number[];
/** 規格外比例 */
export declare function outOfSpec(sorted: readonly number[], spec: RidgelineSpec): {
    below: number | null;
    above: number | null;
};
/** 全部資料（與規格線）的範圍，左右各多 pad 個頻寬讓曲線收尾 */
export declare function ridgelineDomain(groups: readonly {
    sorted: number[];
    bandwidth: number;
}[], spec?: RidgelineSpec, pad?: number): [number, number];
export interface RidgelineOptions {
    bandwidth?: number | 'silverman' | 'scott';
    /** 格點數 */
    resolution?: number;
    domain?: [number, number] | null;
    spec?: RidgelineSpec;
    method?: QuartileMethod;
}
/** 每組的統計與密度（共用同一組格點） */
export declare function ridgelineGroups(series: readonly RidgelineSeries[], o?: RidgelineOptions): {
    groups: RidgelineGroup[];
    grid: number[];
    domain: [number, number];
};
/** 排序：median / mean / sd 依數值（預設由大到小）、name 依名稱；沒有資料的組在最後 */
export declare function sortRidgelineGroups(groups: readonly RidgelineGroup[], sort: RidgelineSort, descending?: boolean): RidgelineGroup[];
/** 數值 ≤ v 的比例（sorted 由小到大）；沒有資料時為 0 */
export declare function shareAtOrBelow(sorted: readonly number[], v: number): number;
/** 兩組的比較：b 相對 a */
export interface RidgelineComparison {
    a: string;
    b: string;
    /** 平均差（b − a） */
    meanDiff: number;
    /** 中位數差（b − a） */
    medianDiff: number;
    /** 標準差比（b ÷ a）；a 的標準差為 0 時為 null */
    sdRatio: number | null;
    /** 規格外比例差（b − a）；沒有規格時為 null */
    outDiff: number | null;
}
/** 比較兩組（任一組沒有資料時為 null） */
export declare function compareRidgelineGroups(a: RidgelineGroup, b: RidgelineGroup): RidgelineComparison | null;
