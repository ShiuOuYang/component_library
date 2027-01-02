/**
 * timeStudy - 工時量測（ChptTimeStudy 使用，也可在報表或後端用同樣的算法）
 *
 * 把一個作業拆成幾個要素，連續量測多個循環；每個要素取平均（剔除異常值），
 * 乘上評比（作業員速度相對於標準的百分比）得到正常時間，再加上寬放得到標準工時。
 */
export interface StudyElement {
    id: string;
    name: string;
    /** 評比（%），100 為標準速度 */
    rating?: number;
}
export interface StudyReading {
    /** 第幾個循環（1 起算） */
    cycle: number;
    /** 要素 id */
    element: string;
    /** 時間（毫秒） */
    ms: number;
    /** 剔除（異常值，不列入平均） */
    excluded?: boolean;
}
export interface ElementStats {
    n: number;
    mean: number;
    min: number;
    max: number;
    /** 樣本標準差 */
    sd: number;
}
export interface StudyResult {
    elements: {
        id: string;
        name: string;
        stats: ElementStats;
        rating: number;
        normal: number;
    }[];
    /** 正常時間（毫秒） */
    normal: number;
    /** 標準工時（毫秒） = 正常時間 × (1 + 寬放%) */
    standard: number;
    /** 完成的循環數（每個要素都有量測的） */
    cycles: number;
}
/** 一組數值的統計 */
export declare function stats(values: readonly number[]): ElementStats;
/** 某要素的統計（不含剔除的） */
export declare function elementStats(readings: readonly StudyReading[], element: string): ElementStats;
/**
 * 建議剔除：跟「其餘各筆」比（不含自己，異常值才不會撐大標準差），
 * 離其餘平均超過 k 個標準差、而且差距超過其餘平均的 minRatio（預設 10%）。至少 4 筆才判斷。
 */
export declare function suggestOutliers(readings: readonly StudyReading[], element: string, k?: number, minRatio?: number): StudyReading[];
/**
 * 需要的循環數：要讓平均值的誤差在 ±accuracy（例如 0.05 = ±5%）內、信賴水準對應 z（1.96 ≈ 95%）
 * n = (z × sd / (accuracy × mean))²，無條件進位；資料不足回傳 null
 */
export declare function cyclesNeeded(values: readonly number[], accuracy?: number, z?: number): number | null;
/** 完成的循環數：每個要素都有量測（含剔除）的循環 */
export declare function completedCycles(elements: readonly StudyElement[], readings: readonly StudyReading[]): number;
/** 標準工時 */
export declare function standardTime(elements: readonly StudyElement[], readings: readonly StudyReading[], allowancePct?: number): StudyResult;
