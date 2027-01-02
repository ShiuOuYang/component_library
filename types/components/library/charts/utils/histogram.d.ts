/**
 * 直方圖的分組（bin）計算。
 *
 * 組寬規則（n 是資料筆數）：
 * - fd（Freedman–Diaconis，預設）：2 × IQR × n^(−1/3)，對離群值不敏感；IQR 為 0 時退回 sturges
 * - sturges：組數 = ⌈log₂ n⌉ + 1，適合接近常態、筆數不多的資料
 * - scott：3.49 × 標準差 × n^(−1/3)
 * 算出來的組寬會取成好讀的數（1、2、2.5、5 × 10ⁿ），組界從組寬的整數倍開始。
 * 多組資料共用同一組 bins，才能疊在一起比較。
 */
import { type BoxStats } from './boxPlot';
export type BinMethod = 'fd' | 'sturges' | 'scott';
export type HistogramNormalize = 'count' | 'percent' | 'density';
export interface HistogramSeries {
    name: string;
    values: number[];
    /** 顏色（任何 CSS 顏色）；不給時依序用類別色 */
    color?: string;
}
export interface HistogramBucket {
    x0: number;
    x1: number;
    /** 每組資料落在這一格的筆數（依 series 順序） */
    counts: number[];
}
export interface HistogramOptions {
    method?: BinMethod;
    /** 直接指定組寬（優先於 count 與 method） */
    width?: number;
    /** 直接指定大約的組數（會取成好讀的組寬） */
    count?: number;
    /** 只看這個範圍內的資料 [min, max]；範圍外的筆數另外回報 */
    range?: [number, number];
    /** 組數上限（避免組寬太小時產生上萬個 bin） */
    maxBins?: number;
}
export interface HistogramResult {
    bins: HistogramBucket[];
    width: number;
    /** 每組資料的有效筆數（有限數值、在範圍內） */
    totals: number[];
    /** 每組資料在 range 外的筆數 */
    outside: number[];
}
/** 取成好讀的組寬：1、2、2.5、5 × 10ⁿ 中不小於 w 的最小者 */
export declare function niceBinWidth(w: number): number;
/** 依規則算原始組寬（還沒取整） */
export declare function rawBinWidth(values: number[], method?: BinMethod): number;
export declare function histogramBins(series: HistogramSeries[], o?: HistogramOptions): HistogramResult;
/** 一格的高度：筆數、占該組百分比、或密度（使面積總和為 1） */
export declare function binHeight(count: number, total: number, width: number, mode: HistogramNormalize): number;
export interface HistogramStats extends BoxStats {
    name: string;
}
export declare function histogramStats(series: HistogramSeries[]): (HistogramStats | null)[];
/**
 * 核密度曲線，換算成和直方圖同一個 y 軸：
 * count → 密度 × n × 組寬；percent → 密度 × 組寬 × 100；density → 原值
 */
export declare function densityCurve(values: number[], width: number, mode: HistogramNormalize, points?: number): {
    x: number;
    y: number;
}[];
