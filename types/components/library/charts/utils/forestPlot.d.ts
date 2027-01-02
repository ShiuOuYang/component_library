export type ForestStatus = 'above' | 'below' | 'overlap' | 'none';
export type ForestSort = 'none' | 'mean' | 'width' | 'status';
export interface ForestRow {
    index: number;
    key: string;
    mean: number;
    lower: number;
    upper: number;
    /** 樣本數；不知道時為 null */
    n: number | null;
    /** 跟目標比：區間整段高於 / 低於 / 跨過目標；沒有目標時為 none */
    status: ForestStatus;
    datum: Record<string, any>;
}
export interface ForestOptions {
    labelField: string;
    valueField: string;
    lowerField: string;
    upperField: string;
    /** 每組原始樣本的欄位（數字陣列）；有給時平均與上下限由樣本算 */
    samplesField?: string;
    nField?: string;
    /** 信賴水準（0～1），預設 0.95 */
    confidence?: number;
    reference?: number | null;
    sort?: ForestSort;
}
/** 標準常態分配的反函數（Acklam 近似，誤差約 1e-9） */
export declare function normalQuantile(p: number): number;
/**
 * 雙尾 t 臨界值（自由度 df、信賴水準 confidence）
 * df = 1、2 用精確公式，其餘用 Cornish-Fisher 展開（df ≥ 3 時誤差小於 0.1%）
 */
export declare function tCritical(df: number, confidence?: number): number;
/** 由樣本算平均與信賴區間；少於 2 筆時回 null */
export declare function sampleInterval(values: readonly unknown[], confidence?: number): {
    mean: number;
    lower: number;
    upper: number;
    n: number;
    sd: number;
} | null;
/** 跟目標比較 */
export declare function forestStatus(lower: number, upper: number, reference: number | null | undefined): ForestStatus;
/** 整理成列：略過算不出區間的組；上下限顛倒時自動對調 */
export declare function forestRows(data: readonly Record<string, any>[], opts: ForestOptions): ForestRow[];
/** 數值軸範圍（含目標、可接受範圍）；上下各留 5% */
export declare function forestDomain(rows: readonly ForestRow[], extra?: ReadonlyArray<number | null | undefined>): [number, number];
/** 各狀態的組數 */
export declare function forestCounts(rows: readonly ForestRow[]): Record<ForestStatus, number>;
export interface ForestDiff {
    key: string;
    /** 與基準組的平均差（row − base） */
    diff: number;
    lower: number;
    upper: number;
    /** 區間不含 0 */
    significant: boolean;
}
/**
 * 兩組平均差的信賴區間（Welch：不假設變異相同）。
 * 兩個區間重疊不代表沒有顯著差異，要看平均差本身的區間。
 */
export declare function forestDiff(row: ForestRow, base: ForestRow, confidence?: number): ForestDiff;
/**
 * 假設目前的平均與標準差不變，要多少樣本區間才不再跨過目標。
 * 樣本數未知、平均剛好等於目標、或超過 maxN 時為 null。
 */
export declare function forestRequiredN(row: ForestRow, reference: number, confidence?: number, maxN?: number): number | null;
