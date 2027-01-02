/**
 * weigh - 秤重站的計算（ChptWeighStation 使用）
 *
 * - 穩定判斷：電子秤有送 ST / US 就用秤的判斷；沒有的話看最近 windowMs 內讀值的變動是否都在 delta 以內
 * - 淨重 = 毛重 − 扣重，依小數位數四捨五入（避免 0.1 + 0.2 這種浮點誤差顯示出來）
 */
export interface WeightSample {
    /** 時間（epoch 毫秒） */
    at: number;
    value: number;
}
export interface StableOptions {
    /** 要穩定多久（毫秒），預設 800 */
    windowMs?: number;
    /** 容許的變動（最大 − 最小），預設 0 */
    delta?: number;
    /** 現在時間，預設最後一筆的時間 */
    now?: number;
}
/** 讀值是否穩定：最近 windowMs 都有讀值，而且變動在 delta 以內 */
export declare function isStableSeries(samples: readonly WeightSample[], options?: StableOptions): boolean;
/** 只留判斷穩定需要的讀值（最近 keepMs，至少留一筆在視窗前） */
export declare function pushWeightSample(samples: readonly WeightSample[], sample: WeightSample, keepMs?: number): WeightSample[];
/** 依小數位數四捨五入 */
export declare function roundWeight(value: number, decimals: number): number;
/** 淨重 */
export declare function netWeight(gross: number, tare: number, decimals?: number): number;
