/**
 * 經驗累積分布（ECDF）
 * - F(x) = 樣本中 ≤ x 的比例；畫成階梯線，不需要分組或假設分配
 * - 兩組比較用 Kolmogorov–Smirnov 雙樣本檢定：D = 兩條階梯線的最大垂直距離
 * - 信賴帶用 Dvoretzky–Kiefer–Wolfowitz 不等式：F(x) ± √(ln(2/α) / 2n)
 */
export interface EcdfGroup {
    key: string;
    /** 由小到大排序的值 */
    values: number[];
    n: number;
    rows: Record<string, any>[];
}
export interface EcdfOptions {
    valueField: string;
    /** 分組欄位；空字串時全部一組 */
    groupField?: string;
    /** 組的順序；沒列到的依出現順序接在後面 */
    groups?: readonly string[];
}
export interface KsResult {
    /** 最大垂直距離 */
    d: number;
    /** 距離最大的位置 */
    at: number;
    /** 兩組在該位置的累積比例 */
    fa: number;
    fb: number;
    /** 近似 p 值（漸近 Kolmogorov 分配） */
    p: number;
}
/** 依組整理並排序；非數字的列略過 */
export declare function ecdfGroups(data: readonly Record<string, any>[], opts: EcdfOptions): EcdfGroup[];
/** F(x)：≤ x 的比例；空資料為 0 */
export declare function ecdfAt(sorted: readonly number[], x: number): number;
/** 落在 lo～hi 之間（含兩端）的比例；空資料為 0 */
export declare function ecdfBetween(sorted: readonly number[], lo: number, hi: number): number;
/** 最小的 x 使 F(x) ≥ p（p 在 0～1）；空資料為 NaN */
export declare function ecdfQuantile(sorted: readonly number[], p: number): number;
/** Kolmogorov 分配的右尾機率 Q(λ) = 2 Σ (−1)^(j−1) e^(−2j²λ²) */
export declare function kolmogorovQ(lambda: number): number;
/** 雙樣本 KS 檢定；任一組少於 1 個值時為 null */
export declare function ksTwoSample(a: readonly number[], b: readonly number[]): KsResult | null;
/** DKW 信賴帶的半寬：√(ln(2/α) / 2n) */
export declare function dkwEpsilon(n: number, confidence?: number): number;
/** 階梯線的轉折點：[[x0, F], …]，從 (min, 0) 開始，到 (max, 1) */
export declare function ecdfSteps(sorted: readonly number[]): [number, number][];
