/**
 * 相關矩陣（CorrelationMatrix）的統計
 *
 *   - Pearson：線性相關；Spearman：等級相關（先換成排名，同分取平均排名），對離群值與非線性的單調關係較穩
 *   - 成對完整：每一對參數只用兩個值都有的資料（缺值不會讓整筆被丟掉）
 *   - p 值：t = r √((n − 2) / (1 − r²))，自由度 n − 2 的雙尾機率（不完全 Beta 函數）
 *   - 聚類排序：距離 1 − |r|、平均連結的階層式聚類，相關的參數會排在一起
 */
export type CorrelationMethod = 'pearson' | 'spearman';
export declare const toNum: (v: unknown) => number | null;
/** 排名（1 起算），同分取平均排名 */
export declare function ranks(values: number[]): number[];
/** Pearson 相關係數；少於 2 筆或其中一邊沒有變異時為 null */
export declare function pearson(xs: number[], ys: number[]): number | null;
/** 正規化不完全 Beta 函數 I_x(a, b) */
export declare function incompleteBeta(x: number, a: number, b: number): number;
/** 相關係數 r（n 筆）是否為 0 的雙尾 p 值 */
export declare function correlationPValue(r: number, n: number): number | null;
export interface CorrelationCell {
    r: number | null;
    n: number;
    p: number | null;
}
/**
 * 相關矩陣（成對完整）
 *
 * ✅ 每個值只讀一次、每一欄只排序一次，左下與右上是同一個值也只算一次：
 * 兩萬筆 × 二十欄時，原本每比一對欄位都要重看一遍資料，Spearman 還要重新排序兩次
 */
export declare function correlationMatrix(rows: Record<string, any>[], keys: string[], method?: CorrelationMethod): CorrelationCell[][];
export interface CorrelationPair {
    /** 在 matrix 中的位置；有 focus 時 i 是 focus、j 是另一個 */
    i: number;
    j: number;
    r: number;
    n: number;
    p: number | null;
}
/**
 * 相關性由強到弱的配對（依 |r|；不含自己、每一對只列一次）。
 * @param options.focus 只列與這個索引有關的配對
 * @param options.alpha 只列 p < alpha 的配對（0 或不給時全部列出）
 */
export declare function correlationPairs(matrix: readonly (readonly CorrelationCell[])[], options?: {
    focus?: number | null;
    alpha?: number;
}): CorrelationPair[];
/**
 * 聚類排序：距離 1 − |r|（沒有 r 時視為 1），平均連結，回傳排序後的索引。
 * 參數數量通常不超過幾十個，O(k³) 就夠了。
 */
export declare function clusterOrder(matrix: CorrelationCell[][]): number[];
