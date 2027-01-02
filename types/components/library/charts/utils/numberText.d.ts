export type NumberFormat = (v: number) => string;
/** 這麼寬的範圍要幾位小數才看得出差別：0.5 是 3 位、40 是 1 位、800 以上不用 */
export declare const spanDecimals: (span: number) => number;
/**
 * 一個數值：整數部分一位都不少，小數留到一共 digits 位有效數字
 * @param span 這組數值的範圍（最大減最小）。範圍很窄時多留幾位小數，10,000.2 與 10,000.4 才看得出差別
 * @param least 至少留幾位小數
 */
export declare function numberText(v: number, digits?: number, span?: number, least?: number): string;
/** 照 numberText 的規則四捨五入，回傳數字 */
export declare function tidyNumber(v: number, digits?: number, span?: number): number;
/**
 * 一組刻度：小數位剛好分得出每一個，不會有兩個寫起來一樣
 * @param custom 使用者給的格式；有給就用它
 * @param compact 大數縮寫（1.5k、2M、3B）。縮寫後兩位小數還分不出來時不縮寫
 */
export declare function ticksFormat(ticks: readonly number[], custom?: NumberFormat | null, compact?: boolean): NumberFormat;
/**
 * 一組資料寫到小數第幾位
 * @param max 最多算幾位；數值本來就很小時（0.0000012）自動放寬
 */
export declare function decimalsIn(values: readonly number[], max?: number): number;
/** 件數的刻度：資料很少時 d3 會切到 0.5、0.2，只留整數 */
export declare const wholeTicks: (ticks: readonly number[]) => number[];
/**
 * 資料可能是件數、也可能不是的軸：都是整數時只標整數，只有一兩件的時候才不會出現 0.5 件
 * @param whole 資料是不是都是整數。刻度有小數時才會問，大量資料不用每次都看過一遍
 * @returns 整數的刻度不到兩個時照原本的（放大到 3 與 4 之間，沒有小數就看不出位置）
 */
export declare function countTicks(ticks: readonly number[], whole: () => boolean): number[];
