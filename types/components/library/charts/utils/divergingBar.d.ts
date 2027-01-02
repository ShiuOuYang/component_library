/**
 * 發散長條圖（李克特量表、滿意度問卷）的資料整理。
 *
 * 每一列是一題（或一個部門），counts 依序是各級的人數，從最負面到最正面（例如「非常不同意」→「非常同意」）。
 * 負面的級往左畫、正面的往右畫，中間那條線就是「好壞的分界」：一眼看出哪題正面多、哪題負面多。
 *
 * 級數是奇數時中間那級是中立：
 *   split —— 中立跨在中線兩側各一半（最常見，總長一樣，方便比較）
 *   side  —— 中立另外畫在右側一欄，主圖只比正面與負面
 */
export interface DivergingBarDatum {
    label: string;
    /** 各級的數量，順序與 levels 相同（最負面 → 最正面） */
    counts: readonly (number | null | undefined)[];
}
export type DivergingNeutral = 'split' | 'side';
export type DivergingMode = 'percent' | 'count';
export type DivergingSort = 'none' | 'positive' | 'negative';
export interface DivergingSegment {
    level: number;
    /** 原始數量 */
    count: number;
    /** 佔該列總數的比例（0～1） */
    share: number;
    /** 畫在主圖的起訖（percent 模式是比例、count 模式是數量；負的在中線左側） */
    x0: number;
    x1: number;
    /** 中立且 neutral=side 時為 true：畫在右側一欄 */
    side: boolean;
}
export interface DivergingRow {
    label: string;
    /** 原始順序 */
    index: number;
    total: number;
    /** 各側合計的比例（中立另計） */
    negative: number;
    neutral: number;
    positive: number;
    segments: DivergingSegment[];
}
/** 第幾級是中立（偶數級沒有中立，回傳 -1） */
export declare function neutralLevel(levels: number): number;
/** 某一級是負面（-1）、中立（0）或正面（1） */
export declare function levelSide(level: number, levels: number): -1 | 0 | 1;
/**
 * 算出每一列各段的位置
 * @param levels 級數（例如 5）
 */
export declare function divergingRows(data: readonly DivergingBarDatum[], levels: number, o?: {
    neutral?: DivergingNeutral;
    mode?: DivergingMode;
}): DivergingRow[];
/** 列的排序：依正面（或負面）比例由高到低；sortLevel 指定時依那一級的比例 */
export declare function sortDivergingRows(rows: readonly DivergingRow[], sort: DivergingSort, sortLevel?: number | null): DivergingRow[];
/** 主圖左右各要畫多寬（對稱，中線在正中間） */
export declare function divergingExtent(rows: readonly DivergingRow[]): number;
/** 右側中立欄的最大值 */
export declare function divergingSideMax(rows: readonly DivergingRow[]): number;
/** 淨分：正面比例 − 負面比例（−1～1） */
export declare function divergingNet(row: Pick<DivergingRow, 'positive' | 'negative'>): number;
export interface DivergingComparison {
    /** 先選的列 */
    a: string;
    /** 後選的列；差 = b − a */
    b: string;
    positiveDiff: number;
    negativeDiff: number;
    neutralDiff: number;
    netDiff: number;
}
/** b 相對 a 的差異（比例的差，乘 100 就是百分點） */
export declare function compareDivergingRows(a: DivergingRow, b: DivergingRow): DivergingComparison;
