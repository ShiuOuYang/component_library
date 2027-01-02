export interface BumpSeriesInput {
    name: string;
    /** 每一期的數值（或名次，見 valueType）；null 為缺期 */
    values: readonly (number | null | undefined)[];
    color?: string;
}
export interface BumpRow {
    name: string;
    color?: string;
    index: number;
    values: (number | null)[];
    ranks: (number | null)[];
    /** 第一個 / 最後一個有名次的期 */
    first: number | null;
    last: number | null;
    best: number | null;
    worst: number | null;
    /** 名次變化：第一期名次 − 最後一期名次（正的 = 進步） */
    change: number | null;
}
/**
 * 一期的名次：order 'desc' 數值大的第 1（良率）、'asc' 數值小的第 1（不良率）；
 * 同分同名次，下一名跳號（1、1、3）。缺值為 null。
 */
export declare function rankPeriod(values: readonly (number | null | undefined)[], order?: 'desc' | 'asc'): (number | null)[];
export interface BumpOptions {
    periods: number;
    order?: 'desc' | 'asc';
    /** values 本身就是名次 */
    valueType?: 'value' | 'rank';
}
export declare function bumpRows(series: readonly BumpSeriesInput[], o: BumpOptions): BumpRow[];
/** 最大名次（y 軸範圍） */
export declare function maxRank(rows: readonly BumpRow[]): number;
/** 依最後一期名次排序（沒有名次的在最後），鍵盤順序與資料表用 */
export declare function sortByLastRank(rows: readonly BumpRow[]): BumpRow[];
/** 同一期、同名次的序列（標籤錯開用）：回傳每個序列在該組中的位置與該組大小 */
export declare function tieOffsets(rows: readonly BumpRow[], period: number): Map<string, {
    k: number;
    n: number;
}>;
/** 兩期之間的名次變化 */
export interface BumpMover {
    name: string;
    index: number;
    /** 起始期與結束期的名次 */
    from: number;
    to: number;
    /** from − to（正的 = 進步） */
    change: number;
}
/**
 * 比較兩期的名次：只列兩期都有名次的序列，依進步多到退步多排序（同變化依結束期名次）
 * @param from 起始期索引
 * @param to 結束期索引
 */
export declare function compareBumpPeriods(rows: readonly BumpRow[], from: number, to: number): BumpMover[];
