/**
 * 散佈圖（ScatterChart）的迴歸與選取
 *
 *   - 最小平方法直線迴歸：斜率、截距、R²、殘差標準誤
 *   - 平均反應的 95% 信賴帶：ŷ ± t(0.975, n−2) · s · √(1/n + (x − x̄)² / Sxx)
 *     —— 是「這條線」的不確定範圍（點越少、越靠兩端越寬），不是個別點的預測區間
 *   - 框選：哪些點落在框裡
 */
export interface ScatterPoint {
    x: number;
    y: number;
    /** 分類（不同顏色、可分別做迴歸） */
    category?: string;
    /** 提示裡顯示的名稱（批號、序號） */
    label?: string;
    id?: string | number;
}
export interface Regression {
    slope: number;
    intercept: number;
    /** 決定係數 */
    r2: number;
    /** 相關係數（含正負號） */
    r: number;
    n: number;
    meanX: number;
    /** Σ(x − x̄)² */
    sxx: number;
    /** 殘差標準誤 √(SSE / (n − 2)) */
    se: number;
    xMin: number;
    xMax: number;
}
/** 直線迴歸；有限數值的點少於 2 個、或 x 全部相同時回傳 null */
export declare function linearRegression(points: Array<{
    x: number;
    y: number;
}>): Regression | null;
export declare function tQuantile975(df: number): number;
export declare const predict: (reg: Regression, x: number) => number;
/** 信賴帶在 x 的半寬；n ≤ 2 時沒有自由度，回傳 0 */
export declare function bandHalfWidth(reg: Regression, x: number): number;
/** 信賴帶的取樣點（x0 到 x1 均分 steps 段） */
export declare function bandPoints(reg: Regression, x0: number, x1: number, steps?: number): Array<{
    x: number;
    y: number;
    lo: number;
    hi: number;
}>;
/** 落在框（像素座標，任意兩角）裡的點的索引 */
export declare function indicesInRect(px: ArrayLike<number>, py: ArrayLike<number>, x0: number, y0: number, x1: number, y1: number): number[];
/** 迴歸式的文字：y = 1.23x − 4.5 */
export declare function formatEquation(reg: Regression, fmt: (n: number) => string): string;
