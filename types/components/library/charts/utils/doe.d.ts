export interface DoeRun {
    /** 各因子的編碼（−1 / +1） */
    x: number[];
    y: number;
}
export interface DoeDesign {
    runs: DoeRun[];
    /** 各因子實際的低 / 高水準 */
    levels: [unknown, unknown][];
    /** 因子不是兩個水準、或量測值不是數字而略過的列數 */
    dropped: number;
    /** 有因子不是剛好兩個水準（無法分析） */
    invalidFactors: number[];
}
export interface DoeTerm {
    /** 'A'、'B'、'AB'… */
    key: string;
    /** 因子的索引 */
    factors: number[];
}
export interface DoeEffect {
    term: DoeTerm;
    effect: number;
    /** 迴歸係數 = 效果 / 2 */
    coef: number;
    /** 標準化效果（t 值）；無法估計時為 NaN */
    t: number;
    significant: boolean;
}
export interface DoeAnalysis {
    effects: DoeEffect[];
    mean: number;
    n: number;
    method: 'replicates' | 'lenth' | 'none';
    df: number;
    /** 顯著的門檻（標準化效果） */
    tCrit: number;
    /** 效果的標準誤（重複法）或 PSE（Lenth 法） */
    se: number;
}
export declare const factorLetter: (i: number) => string;
/**
 * 把資料列編碼成 −1 / +1。levels 可指定每個因子的 [低, 高]；不給時用出現的兩個值（數字由小到大）。
 * 已經是 −1 / +1 的資料照樣適用（−1 為低）。
 */
export declare function codeDesign(data: Record<string, any>[], factors: string[], response: string, levels?: Record<string, [unknown, unknown]>): DoeDesign;
/** 所有到 maxOrder 階的項：A、B、C、AB、AC、BC、ABC… */
export declare function doeTerms(k: number, maxOrder?: number): DoeTerm[];
/** 小數自由度：在相鄰兩個整數之間線性內插 */
export declare function tCrit975(df: number): number;
export declare function analyzeDoe(runs: DoeRun[], k: number, maxOrder?: number): DoeAnalysis;
/** 主效果：每個因子低 / 高水準的平均 */
export declare function mainEffectMeans(runs: DoeRun[], k: number): {
    low: number;
    high: number;
}[];
/** 交互作用：因子 a 在 x 軸、因子 b 分兩條線；回傳 [b 低, b 高] × [a 低, a 高] 的平均 */
export declare function interactionMeans(runs: DoeRun[], a: number, b: number): [[number, number], [number, number]];
