export interface AgreementRecord {
    part: string;
    appraiser: string;
    rating: string;
    /** 標準答案；沒有時不做 vs 標準的分析 */
    standard?: string | null;
}
export interface AgreementRate {
    matched: number;
    inspected: number;
    /** 0 ~ 1 */
    rate: number;
    lo: number;
    hi: number;
}
export interface AppraiserAgreement {
    appraiser: string;
    /** 評估者內（每個零件至少判定 2 次才算） */
    within: AgreementRate | null;
    withinKappa: number;
    /** 評估者 vs 標準 */
    vsStandard: AgreementRate | null;
    vsStandardKappa: number;
    /** 誤判次數：standard → rating → 次數（只記錯的） */
    misclassified: Record<string, Record<string, number>>;
    /** 同一零件的判定不一致的零件數 */
    mixed: number;
}
export interface PartAgreement {
    part: string;
    standard: string | null;
    /** 評估者 → 各次判定 */
    ratings: Record<string, string[]>;
    /** 所有判定都一樣 */
    allAgree: boolean;
    /** 所有判定都等於標準（沒有標準時為 null） */
    allCorrect: boolean | null;
}
export interface AgreementAnalysis {
    categories: string[];
    parts: string[];
    appraisers: string[];
    hasStandard: boolean;
    /** 每位評估者對每個零件最多判定幾次 */
    trials: number;
    byAppraiser: AppraiserAgreement[];
    between: AgreementRate | null;
    betweenKappa: number;
    allVsStandard: AgreementRate | null;
    allVsStandardKappa: number;
    details: PartAgreement[];
}
/** Beta 分布的反函數（二分法） */
export declare function betaInv(p: number, a: number, b: number): number;
/** x / n 的 95%（或指定信心水準）Clopper–Pearson 精確信賴區間 */
export declare function clopperPearson(x: number, n: number, confidence?: number): [number, number];
/**
 * Fleiss' kappa。counts[i][j] = 第 i 個對象被判成第 j 類的次數；每個對象的判定次數可以不同（至少 2 次才計入）。
 * 無法計算（例如全部判成同一類）時回傳 NaN。
 */
export declare function fleissKappa(counts: number[][]): number;
/** Cohen's kappa（成對的判定）；無法計算時回傳 NaN */
export declare function cohenKappa(pairs: [string, string][], categories: string[]): number;
/** 分析；categories 可指定類別順序（不給時依出現順序，標準答案的類別也算進去） */
export declare function analyzeAgreement(records: AgreementRecord[], categories?: string[]): AgreementAnalysis;
export type KappaLevel = 'excellent' | 'acceptable' | 'poor';
/** 常用的 kappa 判讀：≥ 0.9 很好、≥ 0.7 可接受、其餘需要改善 */
export declare function kappaLevel(k: number): KappaLevel | null;
