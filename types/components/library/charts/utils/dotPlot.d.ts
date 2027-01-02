/**
 * 點圖（Cleveland dot plot）的計算（純函式，方便測試）
 *
 * 一列一個類別，每個系列一個點畫在同一條數值軸上，點之間連一條線表示差距：
 * 各線三班的不良率、各機台早中晚的 Cycle Time、各廠今年與去年的能耗。
 */
export interface DotSeries {
    key: string;
    label?: string;
    color?: string;
}
export interface DotValue {
    series: string;
    /** 系列在 series 裡的位置（顏色依它） */
    seriesIndex: number;
    label: string;
    value: number;
}
export interface DotPlotRow {
    /** 原始資料的位置 */
    index: number;
    key: string;
    /** 可見系列中有數值的點，依數值由小到大 */
    values: DotValue[];
    min: number | null;
    max: number | null;
    /** max − min；少於兩個點時為 0 */
    range: number;
    mean: number | null;
    datum: Record<string, any>;
}
/** none、range-desc（差距大到小）、max-desc、min-asc，'series:<key>' 依某系列由大到小；diff-desc / diff-asc 依比較的差值（需要 compare） */
export type DotPlotSort = 'none' | 'range-desc' | 'max-desc' | 'min-asc' | 'diff-desc' | 'diff-asc' | `series:${string}`;
/** 比較的兩個系列：[起點, 終點]，差值是終點 − 起點 */
export type DotPlotCompare = [string, string];
export interface DotPlotOptions {
    categoryField?: string;
    series?: readonly DotSeries[];
    hidden?: readonly string[];
    sort?: DotPlotSort;
    compare?: DotPlotCompare | null;
}
/** 沒有指定系列時：取類別欄位以外的數值欄位 */
export declare function inferDotSeries(data: readonly Record<string, any>[], categoryField?: string): DotSeries[];
export declare function dotPlotRows(data: readonly Record<string, any>[], o?: DotPlotOptions): DotPlotRow[];
/** 數值軸範圍：含參考值，左右各留 5%；只有一個值時上下各 10%（0 時 ±1） */
export declare function dotDomain(rows: readonly DotPlotRow[], reference?: number | null): [number, number];
/** 差距最大的一列 */
export declare function widestRow(rows: readonly DotPlotRow[]): DotPlotRow | null;
export interface DotDiff {
    from: number;
    to: number;
    /** to − from */
    diff: number;
}
/** 一列在兩個系列之間的差值；任一邊沒有值時為 null */
export declare function dotDiff(row: DotPlotRow, compare: DotPlotCompare): DotDiff | null;
export interface DotDiffSummary {
    /** 兩邊都有值的列數 */
    n: number;
    up: number;
    down: number;
    /** 差值的平均；沒有可比較的列時為 null */
    mean: number | null;
}
export declare function dotDiffSummary(rows: readonly DotPlotRow[], compare: DotPlotCompare): DotDiffSummary;
export type DotLimitSide = 'upper' | 'lower';
/** 是否超出參考線（剛好等於不算） */
export declare function isDotBeyond(value: number, reference: number, side: DotLimitSide): boolean;
/** 超出參考線的點數，依系列分開（只列有超出的，順序同 series） */
export declare function dotBeyond(rows: readonly DotPlotRow[], reference: number, side: DotLimitSide): {
    total: number;
    bySeries: {
        series: string;
        label: string;
        count: number;
    }[];
};
export type DotMove = 'up' | 'down' | 'left' | 'right' | 'first' | 'last';
/**
 * 鍵盤移動：↑ ↓ 換列（盡量停在同一個系列）、← → 在同一列的點之間（由小到大）移動
 * @returns { r, d }：列位置與該列 values 的位置
 */
export declare function dotStep(rows: readonly DotPlotRow[], r: number, d: number, move: DotMove): {
    r: number;
    d: number;
};
