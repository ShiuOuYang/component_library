/**
 * 平行座標圖（ParallelCoordinatesChart）的刻度與篩選
 *
 *   - 每個參數一條垂直軸，各自的範圍（不給時依資料，取整）；reverse 讓「越小越好」的軸反過來
 *   - 每一筆資料是一條折線，經過每條軸上自己的值
 *   - 框選（brush）：在軸上框出一段範圍，所有軸的條件都符合的線才算「選到」
 */
export interface ParallelAxis {
    key: string;
    label: string;
    unit?: string;
    /** 範圍；不給時依資料取整 */
    domain?: [number, number];
    /** 反轉（小的在上面） */
    reverse?: boolean;
}
export type ParallelRow = Record<string, any>;
/** 數值：數字或可轉成數字的字串；null、空字串、其他都不算（Number(null) 是 0，不能直接用） */
export declare const toNum: (v: unknown) => number | null;
/** 每條軸的範圍：[下, 上]（數值） */
export declare function axisDomains(rows: ParallelRow[], axes: ParallelAxis[]): Record<string, [number, number]>;
/** 值在軸上的比例：0 = 底、1 = 頂（reverse 時相反）；非數值回傳 null */
export declare function axisRatio(v: unknown, domain: [number, number], reverse?: boolean): number | null;
export type Brushes = Record<string, [number, number]>;
/** 這一筆是否符合所有框選（沒有值的軸不符合） */
export declare function passesBrushes(row: ParallelRow, brushes: Brushes): boolean;
/** 軸換位置：把 from 移到 to（不改原陣列） */
export declare function moveAxis(order: string[], from: number, to: number): string[];
/** 拖曳軸到 x（像素）時應該排到第幾個：依其他軸的位置 */
export declare function indexAtX(x: number, positions: number[]): number;
/**
 * 離 (x, y) 最近的線段。算的是到線的垂直距離：很斜的線，上下差很多也可能很近
 * @param segments 每條線在左右兩軸的 y；有缺值的那一段沒有畫線
 * @param width 兩軸的距離；x 從左邊那條軸算起
 * @returns 第幾條；一樣近時取後面的（畫在上面）；都比 maxDistance 遠時為 -1
 */
export declare function nearestSegment(segments: readonly (readonly [number | null, number | null])[], width: number, x: number, y: number, maxDistance: number): number;
export interface OutcomeComparison {
    /** 選到與其他各有幾筆（有結果值的） */
    n: number;
    rest: number;
    mean: number;
    restMean: number;
}
/** 框選到的與其他的在某個結果欄位（良率、不良率）差多少；任一邊沒有值時為 null */
export declare function compareOutcome(rows: readonly ParallelRow[], brushes: Brushes, key: string): OutcomeComparison | null;
export interface BestWindowOptions {
    /** 取結果最好的多少比例（0～1），預設 0.2，至少 3 筆 */
    share?: number;
    higherIsBetter?: boolean;
    /** 框住這些資料中間的多少比例（0～1），預設 0.8 */
    coverage?: number;
}
/**
 * 結果最好的那些資料，參數集中在哪裡
 * @description 每個參數取最好那群的中間 80%；範圍不到全部資料的四分之三才算集中，散得和全部差不多的參數不框
 * @returns 可以直接當作框選範圍；找不到集中的參數時是空物件
 */
export declare function bestWindow(rows: readonly ParallelRow[], keys: readonly string[], outcome: string, options?: BestWindowOptions): Brushes;
