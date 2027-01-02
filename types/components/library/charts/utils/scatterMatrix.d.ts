/**
 * 散佈圖矩陣（scatter plot matrix, SPLOM）計算
 *
 * 多個製程參數兩兩畫散佈圖：下三角是散佈圖、上三角是相關係數、對角線是分布。
 * 一次看出哪些參數彼此相關、哪些點在每一張圖都偏離。
 */
import { type CorrelationMethod } from './correlation';
export interface MatrixField {
    key: string;
    label?: string;
    unit?: string;
}
export interface MatrixColumn {
    key: string;
    label: string;
    unit: string;
    /** 每一列的值；非數字為 null */
    values: Array<number | null>;
    extent: [number, number];
}
export interface MatrixBin {
    x0: number;
    x1: number;
    count: number;
}
export interface MatrixBrush {
    /** 框選的兩個欄位 */
    x: string;
    y: string;
    x0: number;
    x1: number;
    y0: number;
    y1: number;
}
/** 推測數值欄位：第一列裡是數字的欄位（排除指定欄位） */
export declare function inferMatrixFields(data: readonly Record<string, any>[], exclude?: readonly string[]): MatrixField[];
/** 每個欄位一欄：值與範圍（全部相同時上下各留一點） */
export declare function matrixColumns(data: readonly Record<string, any>[], fields: readonly MatrixField[]): MatrixColumn[];
/**
 * 兩欄都有值的列才算相關係數；少於 3 筆為 null
 * @param method pearson 線性相關；spearman 先換成排名，不怕離群值與彎曲的單調關係
 * @param only 只算這些列（框選到的）
 */
export declare function pairCorrelation(a: MatrixColumn, b: MatrixColumn, method?: CorrelationMethod, only?: ReadonlySet<number>): {
    r: number | null;
    n: number;
};
/** 對角線的分布：等寬分箱 */
export declare function columnBins(col: MatrixColumn, bins?: number): MatrixBin[];
/** 框選：回傳落在範圍內的列位置（兩欄都要有值） */
export declare function brushIndices(columns: readonly MatrixColumn[], brush: MatrixBrush): number[];
/** 相關最強的一對（|r| 最大） */
export declare function strongestPair(columns: readonly MatrixColumn[], method?: CorrelationMethod): {
    a: string;
    b: string;
    r: number;
} | null;
/** 所有參數組合依 |r| 由大到小（算不出來的不列；一樣時維持欄位順序） */
export declare function rankedPairs(columns: readonly MatrixColumn[], method?: CorrelationMethod): Array<{
    a: string;
    b: string;
    r: number;
    n: number;
}>;
export interface MatrixComparison {
    key: string;
    /** 選到的列與其他列的平均 */
    mean: number;
    rest: number;
    /** 差幾個標準差（全部資料的標準差）；沒有變異時為 0 */
    z: number;
}
/** 選到的列與其他列在每個欄位差多少，依差距由大到小；任一邊沒有值的欄位略過 */
export declare function compareSelection(columns: readonly MatrixColumn[], selected: ReadonlySet<number>): MatrixComparison[];
export type MatrixMove = 'up' | 'down' | 'left' | 'right' | 'first' | 'last';
/** 鍵盤在格子之間移動（row = y 欄、col = x 欄） */
export declare function matrixStep(n: number, row: number, col: number, move: MatrixMove): {
    row: number;
    col: number;
};
