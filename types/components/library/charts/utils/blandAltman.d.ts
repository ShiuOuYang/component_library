export type BlandAltmanMode = 'absolute' | 'percent';
export type BlandAltmanStatus = 'inside' | 'above' | 'below';
export interface BlandAltmanPoint {
    index: number;
    label: string;
    a: number;
    b: number;
    /** (a + b) / 2 */
    mean: number;
    /** a − b；percent 模式為 (a − b) / 平均 × 100 */
    diff: number;
    datum: Record<string, any>;
}
export interface BlandAltmanStats {
    n: number;
    bias: number;
    sd: number;
    /** 一致性界限 */
    lower: number;
    upper: number;
    /** 偏差與兩條界限各自的信賴區間 */
    biasCI: [number, number];
    lowerCI: [number, number];
    upperCI: [number, number];
    /** 差值對平均的迴歸 */
    slope: number;
    intercept: number;
    /** 斜率顯著不為 0（比例偏差） */
    proportional: boolean;
    /** 偏差的信賴區間不含 0（系統性偏差） */
    biased: boolean;
}
export interface BlandAltmanOptions {
    aField: string;
    bField: string;
    labelField?: string;
    mode?: BlandAltmanMode;
}
/** 整理成點；任一邊不是數字的列略過，percent 模式下平均為 0 的列略過 */
export declare function blandAltmanPoints(data: readonly Record<string, any>[], opts: BlandAltmanOptions): BlandAltmanPoint[];
/**
 * 偏差、一致性界限與信賴區間（少於 2 點時回 null）
 * - 界限的信賴區間用 Bland & Altman（1986）的近似：SE = sd × √(3 / n)
 */
export declare function blandAltmanStats(points: readonly BlandAltmanPoint[], confidence?: number): BlandAltmanStats | null;
/** 點在界限內、上方或下方 */
export declare function blandAltmanStatus(p: BlandAltmanPoint, s: BlandAltmanStats | null): BlandAltmanStatus;
/** 差值落在 ±limit（可接受誤差）以內的比例；沒有點時為 null */
export declare function withinLimit(points: readonly BlandAltmanPoint[], limit: number): number | null;
