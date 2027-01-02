/**
 * 機率圖（常態 / 對數常態 / Weibull）：繪圖位置、配適線、信賴帶、Anderson-Darling 檢定。
 * 演算法與 Minitab 預設相同：中位秩 (i − 0.3) / (n + 0.4)；常態與對數常態用平均與樣本標準差；Weibull 用最小平方（X 對 Y 迴歸）。
 */
export type ProbabilityDistribution = 'normal' | 'lognormal' | 'weibull';
/** 標準常態累積機率；用 erfc（Numerical Recipes erfcc，相對誤差 < 1.2e-7），尾端也準 */
export declare function normCdf(z: number): number;
/** 標準常態分位數 Φ⁻¹(p)（Acklam，相對誤差 < 1.2e-9） */
export declare function normInv(p: number): number;
/** 中位秩（Benard）：(i − 0.3) / (n + 0.4)，i 從 1 起算 */
export declare const medianRank: (i: number, n: number) => number;
/** 機率 → 圖上的縱座標（常態 / 對數常態：Φ⁻¹(p)；Weibull：ln(−ln(1 − p))） */
export declare function probToY(p: number, dist: ProbabilityDistribution): number;
/** 縱座標 → 機率 */
export declare function yToProb(y: number, dist: ProbabilityDistribution): number;
/** 資料值 → 橫座標的線性空間（對數常態與 Weibull 取 ln） */
export declare const valueToX: (v: number, dist: ProbabilityDistribution) => number;
export declare const xToValue: (x: number, dist: ProbabilityDistribution) => number;
export interface ProbabilityPoint {
    /** 原始值 */
    value: number;
    /** 原始資料的索引 */
    index: number;
    /** 排序後的秩（1 起算） */
    rank: number;
    /** 繪圖位置（中位秩） */
    p: number;
}
export interface ProbabilityFit {
    dist: ProbabilityDistribution;
    n: number;
    /** 常態：平均 / 標準差；對數常態：ln 的平均 / 標準差（location / scale）；Weibull：shape / scale */
    params: {
        location?: number;
        scale: number;
        shape?: number;
    };
    /** 平均 / 標準差（原始資料） */
    mean: number;
    sd: number;
    /** Anderson-Darling 統計量 A² 與 p 值（Weibull 為查表近似：p 只到 0.01–0.25 的範圍，外面回傳邊界） */
    ad: number;
    pValue: number;
    /** p 值是否為邊界（例如 > 0.25 或 < 0.01） */
    pBound: 'gt' | 'lt' | null;
    points: ProbabilityPoint[];
    /** 排除的值（≤ 0 的值不適用於對數常態與 Weibull；非數字） */
    excluded: number;
}
/** 配適線在縱座標 y 的橫座標（線性空間） */
export declare function fitX(fit: ProbabilityFit, y: number): number;
/** 某機率的分位數（原始單位） */
export declare function fitQuantile(fit: ProbabilityFit, p: number): number;
/** 配適分配的 CDF（原始單位） */
export declare function fitCdf(fit: ProbabilityFit, v: number): number;
/**
 * 95% 信賴帶（線性空間的半寬）。常態 / 對數常態：Var(μ̂ + zσ̂) ≈ σ²/n · (1 + z²/2)；
 * Weibull：依迴歸的殘差標準誤近似（在 ln 空間）。
 */
export declare function bandHalfWidth(fit: ProbabilityFit, y: number, z975?: number): number;
/** Anderson-Darling 常態檢定的 p 值（D'Agostino & Stephens，用調整後的 A*） */
export declare function adNormalPValue(a2: number, n: number): number;
/** Weibull 的 A-D p 值（Lockhart & Stephens 臨界值，A* = A²(1 + 0.2/√n)，在表內以對數內插） */
export declare function adWeibullPValue(a2: number, n: number): {
    p: number;
    bound: 'gt' | 'lt' | null;
};
/** A² 統計量（給定配適的 CDF，資料已排序） */
export declare function andersonDarling(sorted: readonly number[], cdf: (v: number) => number): number;
/** 配適：至少要 3 個有效值，否則回傳 null */
export declare function fitProbability(values: readonly unknown[], dist: ProbabilityDistribution): ProbabilityFit | null;
/** 縱軸的機率刻度（百分比）：依高度挑合適的一組 */
export declare function probabilityTicks(dist: ProbabilityDistribution, n: number, compact: boolean): number[];
