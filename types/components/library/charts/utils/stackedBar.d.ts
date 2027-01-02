/**
 * 堆疊長條圖的計算（純函式，方便測試）
 *
 * 資料一列一個類別（例如一天、一條線），系列是欄位（例如各不良類別、各班）。
 * - stacked：同一類別的系列往上疊；負值往下疊（各自從 0 開始）
 * - percent：每個類別疊滿 100%（只算正值）
 * - grouped：系列並排，各自從 0 開始
 */
export type StackedBarMode = 'stacked' | 'grouped' | 'percent';
export interface StackedSeries {
    key: string;
    label?: string;
    color?: string;
}
export interface StackedSegment {
    /** 系列在 series 裡的位置（顏色依它，不因隱藏而改變） */
    seriesIndex: number;
    series: string;
    label: string;
    value: number;
    /** 在數值軸上的起訖（percent 時為 0～1） */
    y0: number;
    y1: number;
    /** 占該類別正值合計的比例 */
    share: number;
}
export interface StackedCategory {
    /** 原始資料的位置 */
    index: number;
    key: string;
    total: number;
    /** 只含可見系列 */
    segments: StackedSegment[];
    datum: Record<string, any>;
}
export interface StackedLayoutOptions {
    categoryField?: string;
    series?: readonly StackedSeries[];
    mode?: StackedBarMode;
    /** 隱藏的系列 key */
    hidden?: readonly string[];
    /** total-desc：依合計由大到小；none：照資料順序 */
    sort?: 'none' | 'total-desc';
    /** 排在最底層的系列（所有類別的這一段都從 0 開始，才好互相比較） */
    base?: string | null;
}
/** 沒有指定系列時：取第一列以外類別欄位的數值欄位 */
export declare function inferSeries(data: readonly Record<string, any>[], categoryField?: string): StackedSeries[];
/** 把 base 那一項移到最前面，其餘順序不變 */
export declare function baseFirst<T>(list: readonly T[], keyOf: (x: T) => string, base?: string | null): T[];
export declare function stackLayout(data: readonly Record<string, any>[], o?: StackedLayoutOptions): StackedCategory[];
/** 數值軸範圍：一定包含 0；percent 為 [0, 1]；全部 0 時 [0, 1] */
export declare function stackDomain(cats: readonly StackedCategory[], mode?: StackedBarMode): [number, number];
/** 各系列合計（只算可見類別；用在圖例） */
export declare function seriesTotals(cats: readonly StackedCategory[]): Map<string, number>;
export interface StackedDiff {
    series: string;
    seriesIndex: number;
    label: string;
    from: number;
    to: number;
    /** to − from */
    diff: number;
    /** 占比的變化（−1～1） */
    shareDiff: number;
}
/** 兩個類別之間各系列的變化（依可見系列）；by 決定依數值或占比的變化由大到小排 */
export declare function stackCompare(from: StackedCategory, to: StackedCategory, by?: 'value' | 'share'): {
    total: number;
    items: StackedDiff[];
};
export type StackMove = 'left' | 'right' | 'up' | 'down' | 'first' | 'last';
/**
 * 鍵盤移動：← → 換類別（系列盡量保持同一個）、↑ ↓ 換系列（堆疊時 ↑ 往上一段）
 * @returns 新的 { c, s }；s 是該類別 segments 的位置
 */
export declare function stackStep(cats: readonly StackedCategory[], c: number, s: number, move: StackMove): {
    c: number;
    s: number;
};
