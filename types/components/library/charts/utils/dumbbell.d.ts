export interface DumbbellDatum {
    label: string;
    /** 改善前 / 上期 / 目標 */
    before: number | null | undefined;
    /** 改善後 / 本期 / 實際 */
    after: number | null | undefined;
    color?: string;
}
/** 越大越好、越小越好、或不判斷好壞 */
export type DumbbellDirection = 'higher' | 'lower' | 'none';
export type DumbbellSort = 'none' | 'change' | 'absChange' | 'before' | 'after' | 'label';
export type DumbbellStatus = 'better' | 'worse' | 'same' | 'neutral';
export interface DumbbellRow {
    label: string;
    before: number | null;
    after: number | null;
    /** after − before（任一缺值時為 null） */
    delta: number | null;
    /** 變化百分比（before 為 0 或缺值時為 null） */
    pct: number | null;
    status: DumbbellStatus;
    color?: string;
    /** 原本的位置 */
    index: number;
}
/** 整理每一列：變化量、百分比、變好或變差（|delta| ≤ tolerance 視為持平） */
export declare function dumbbellRows(data: readonly DumbbellDatum[], direction?: DumbbellDirection, tolerance?: number): DumbbellRow[];
/**
 * 排序：change 依變化量（改善最多的在上；direction 為 none 時由大到小）、absChange 依變化幅度、
 * before / after 依值由大到小、label 依名稱。缺值的列排最後。descending = false 時反過來（缺值仍在最後）。
 */
export declare function sortDumbbellRows(rows: readonly DumbbellRow[], sort: DumbbellSort, direction?: DumbbellDirection, descending?: boolean): DumbbellRow[];
/** 數值範圍：涵蓋所有值（與 extra，例如參考線、0），兩邊留一點空間；全部缺值時回傳 [0, 1] */
export declare function dumbbellDomain(rows: readonly DumbbellRow[], extra?: readonly number[], padding?: number): [number, number];
export interface DumbbellSummary {
    better: number;
    worse: number;
    same: number;
    /** 有前後兩個值的列數 */
    compared: number;
    /** 平均變化量 */
    meanDelta: number | null;
}
export declare function dumbbellSummary(rows: readonly DumbbellRow[]): DumbbellSummary;
export interface DumbbellSelectionSummary {
    /** 選取的列數 */
    count: number;
    /** 有前後兩個值、計入合計的列數 */
    compared: number;
    beforeSum: number;
    afterSum: number;
    /** afterSum − beforeSum */
    delta: number;
    /** 變化百分比（beforeSum 為 0 時 null） */
    pct: number | null;
    /** 平均變化量（沒有可比較的列時 null） */
    meanDelta: number | null;
    better: number;
    worse: number;
}
/** 選取列的合計：只把前後都有值的列加進合計，避免缺值造成假的變化 */
export declare function dumbbellSelectionSummary(rows: readonly DumbbellRow[]): DumbbellSelectionSummary;
/**
 * 標籤避讓（斜率圖兩側）：輸入每個標籤想放的位置，輸出不重疊（間距 ≥ gap）、盡量靠近原位、
 * 且在 [min, max] 範圍內的位置；順序與輸入相同。
 */
export declare function dodgeLabels(positions: readonly number[], gap: number, min?: number, max?: number): number[];
