/**
 * WaterfallChart（瀑布圖）的純函式：把起點、增減、小計整理成每根長條的起訖
 */
/**
 * 項目種類：
 * - start：起點（絕對值，例如投入數、期初）
 * - delta：增減（正數往上、負數往下）
 * - subtotal：小計（畫到目前的累計值；資料的數值會被忽略）
 * - total：總計（同小計，通常放最後）
 */
export type WaterfallKind = 'start' | 'delta' | 'subtotal' | 'total';
export interface WaterfallItem {
    key: string;
    label: string;
    kind: WaterfallKind;
    /** 這一項的數值：start 是絕對值、delta 是增減、subtotal/total 是累計值 */
    value: number;
    /** 長條的兩端（累計值），from 是前一項結束的位置 */
    from: number;
    to: number;
    /** 原始資料；自動加上的總計為 null */
    datum: Record<string, any> | null;
}
export interface WaterfallOptions {
    labelField: string;
    valueField: string;
    /** 種類欄位；沒有這個欄位時第一項當起點（firstIsStart），其餘當增減 */
    kindField?: string | null;
    keyField?: string | null;
    /** 沒有種類欄位時，第一項是起點（絕對值） */
    firstIsStart?: boolean;
    /** 最後自動加一根總計（資料裡最後一項已經是 total 時不加） */
    totalLabel?: string | null;
}
/** 整理成每根長條的起訖 */
export declare function buildWaterfall(data: Record<string, any>[], o: WaterfallOptions): WaterfallItem[];
/**
 * 數值範圍：涵蓋所有長條的兩端。
 * zeroBased 時一定包含 0；否則只看增減的兩端與合計的頂端，下方多留 15% 讓最低的長條看得出長度
 */
export declare function waterfallExtent(items: WaterfallItem[], zeroBased?: boolean): [number, number];
/**
 * 增減佔起點的比例（良率損失：這一站報廢了投入數的幾 %）；
 * 前面沒有起點、或起點是 0 時為 null
 */
export declare function shareOfStart(items: WaterfallItem[], index: number): number | null;
/** 區間合計（瀑布圖選取一段時用） */
export interface WaterfallRange {
    /** 區間第一、最後一項的位置（含） */
    first: number;
    last: number;
    /** 區間開始前的累計值與結束時的累計值 */
    from: number;
    to: number;
    /** 區間內增減項目數 */
    count: number;
    /** 區間內增減的合計（= to − from，不含起點、小計、總計） */
    sum: number;
    increase: number;
    decrease: number;
    /** 合計佔起點的比例；沒有起點時為 null */
    shareOfStart: number | null;
}
/** 算出第 a 項到第 b 項（含，順序不拘）的增減合計 */
export declare function waterfallRange(items: readonly WaterfallItem[], a: number, b: number): WaterfallRange | null;
