/** 全距管制圖支援的子組大小上限（更大的子組請用 X̄-S） */
export declare const MAX_RANGE_SUBGROUP = 10;
export declare function d2(n: number): number;
export declare function d3(n: number): number;
/** c4：樣本標準差的不偏常數 */
export declare function c4(n: number): number;
/** 常見的表列常數（由 d2、d3、c4 推得；給文件與測試對照） */
export declare function controlConstants(n: number): {
    A2: number;
    D3: number;
    D4: number;
    A3: number;
    B3: number;
    B4: number;
};
export declare function mean(values: number[]): number;
/** 樣本標準差（n − 1） */
export declare function stdev(values: number[]): number;
/** 標準常態分配的累積機率 Φ(z)（Abramowitz–Stegun 7.1.26，誤差 < 1.5e-7） */
export declare function normalCdf(z: number): number;
export declare function normalPdf(x: number, mu: number, sigma: number): number;
/** 管制圖種類 */
export type ControlChartType = 'imr' | 'xbar-r' | 'xbar-s' | 'p' | 'u';
/** 一個樣本點（I 圖是一筆量測；X̄ 圖是一個子組；p／u 圖是一批） */
export interface SpcSample {
    /** 畫在主圖上的值（量測值、子組平均、不良率、單位缺點數）；缺值為 null */
    value: number | null;
    /** 畫在副圖上的值（移動全距、全距、標準差）；計數值圖沒有 */
    secondary: number | null;
    /** 子組大小或樣本數 */
    n: number;
    /** 原始資料（子組時為多筆） */
    rows: Record<string, any>[];
    label: string;
}
/** 一條界限（逐點，樣本數不同時每點不同） */
export interface LimitSeries {
    cl: number[];
    ucl: number[];
    lcl: number[];
    /** 每點的 1σ（判異規則用） */
    sigma: number[];
}
/** 使用者指定的固定界限 */
export interface FixedLimits {
    cl: number;
    ucl: number;
    lcl: number;
}
export interface ControlAnalysis {
    type: ControlChartType;
    samples: SpcSample[];
    main: LimitSeries;
    /** 副圖（移動全距／全距／標準差）；p、u 圖為 null */
    secondary: LimitSeries | null;
    /** 估計的製程標準差（計量值圖） */
    sigmaHat: number | null;
}
/**
 * 計算管制界限。
 * @param baseline 只用前 N 個樣本估計界限（第一階段建立界限、第二階段監控）；null 用全部
 * @param fixed 呼叫端指定的固定界限（主圖／副圖），優先於計算值
 */
export declare function computeLimits(type: ControlChartType, samples: SpcSample[], baseline?: number | null, fixed?: {
    main?: FixedLimits | null;
    secondary?: FixedLimits | null;
}): ControlAnalysis;
export interface SampleOptions {
    valueField: string;
    labelField: string;
    /** X̄ 圖：子組欄位（同值的列為一組，依第一次出現的順序）；沒有這個欄位時依 subgroupSize 依序切 */
    subgroupField: string;
    subgroupSize: number;
    /** p／u 圖：不良數（缺點數）與樣本數欄位 */
    defectsField: string;
    sizeField: string;
}
/** 把原始資料整理成樣本點 */
export declare function buildSamples(type: ControlChartType, rows: Record<string, any>[], o: SampleOptions): SpcSample[];
/** 規則說明（編號依 Nelson） */
/** 規則說明（編號依 Nelson）；文字在語系檔 controlChart.rules，這裡保留繁中版本給既有的 import */
export declare const NELSON_RULES: Record<number, string>;
export interface Violation {
    index: number;
    rules: number[];
}
/**
 * 檢查判異規則，回傳每個違規點觸發了哪些規則。
 * 標出的是「讓規則成立的那一點」（與 Minitab 相同）；缺值會中斷連續的計數。
 */
export declare function checkRules(values: (number | null)[], limits: LimitSeries, rules: number[]): Violation[];
export interface CapabilityInput {
    values: number[];
    lsl: number | null;
    usl: number | null;
    /** 組內標準差的子組大小：1 用移動全距、2～10 用全距、更大用標準差 */
    subgroupSize: number;
}
export interface CapabilityResult {
    n: number;
    mean: number;
    /** 整體標準差（Pp、Ppk 用） */
    sigmaOverall: number;
    /** 組內標準差（Cp、Cpk 用） */
    sigmaWithin: number;
    cp: number | null;
    cpk: number | null;
    cpl: number | null;
    cpu: number | null;
    pp: number | null;
    ppk: number | null;
    /** 實際落在規格外的比例換算 PPM */
    ppmObserved: {
        below: number;
        above: number;
        total: number;
    };
    /** 依整體常態分配預估的規格外 PPM */
    ppmExpected: {
        below: number;
        above: number;
        total: number;
    };
}
/** 組內標準差 */
export declare function withinSigma(values: number[], subgroupSize: number): number;
/**
 * 製程能力指標。
 * 只有單邊規格時，Cp／Pp 沒有定義（null），Cpk／Ppk 取有規格的那一邊。
 */
export declare function computeCapability(input: CapabilityInput): CapabilityResult;
export interface CapabilityRangeStats {
    /** 範圍內（lo ≤ v ≤ hi）的筆數 */
    n: number;
    /** 占全部的比例 */
    share: number;
    /** 範圍內的平均；沒有資料為 NaN */
    mean: number;
    /** 範圍內超出規格的筆數 */
    outOfSpec: number;
}
/** 一段數值範圍內的筆數、平均與規格外筆數 */
export declare function capabilityRangeStats(values: readonly number[], lo: number, hi: number, lsl: number | null, usl: number | null): CapabilityRangeStats;
/** 對齊到 step 的倍數，並去掉浮點尾數 */
export declare function snapToStep(v: number, step: number): number;
