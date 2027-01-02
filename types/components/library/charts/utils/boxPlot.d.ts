/**
 * BoxPlotChart（箱型圖、小提琴圖）的純函式：分組、四分位數、鬚與離群值、核密度估計
 */
/**
 * 四分位數的算法：
 * - inclusive：(n − 1)p，Excel QUARTILE.INC、R 預設（type 7）
 * - exclusive：(n + 1)p，Minitab、Excel QUARTILE.EXC（type 6）—— 要跟 Minitab 對數字時用這個
 */
export type QuartileMethod = 'inclusive' | 'exclusive';
/** 已排序的數值取分位數 */
export declare function quantileSorted(sorted: number[], p: number, method?: QuartileMethod): number;
/** 一組數值的統計 */
export interface BoxStats {
    n: number;
    min: number;
    max: number;
    q1: number;
    median: number;
    q3: number;
    iqr: number;
    mean: number;
    /** 樣本標準差（n − 1）；只有一筆時為 0 */
    sd: number;
    /** 離群值的門檻：Q1 − k·IQR、Q3 + k·IQR */
    lowerFence: number;
    upperFence: number;
    /** 鬚的兩端：門檻內最遠的資料點 */
    whiskerLow: number;
    whiskerHigh: number;
    /** 門檻外的值（由小到大） */
    outliers: number[];
}
export interface BoxStatsOptions {
    method?: QuartileMethod;
    /** 鬚的長度：k 倍 IQR；'minmax' 時鬚畫到最小、最大值（沒有離群值） */
    whisker?: number | 'minmax';
}
/** 計算箱型圖的統計；values 必須已由小到大排序 */
export declare function boxStats(sorted: number[], o?: BoxStatsOptions): BoxStats | null;
/** 核密度曲線上的一點 */
export interface DensityPoint {
    value: number;
    density: number;
}
/**
 * Silverman 經驗法則的頻寬：0.9 × min(標準差, IQR ÷ 1.34) × n^(−1/5)。
 * IQR 為 0（大半資料相同）時改用標準差；全部相同時為 0
 */
export declare function silvermanBandwidth(stats: BoxStats): number;
/**
 * 高斯核密度估計，範圍只到資料的最小、最大值（小提琴不畫出沒有資料的地方）。
 * 全部相同（頻寬 0）時回傳空陣列。
 */
export declare function kernelDensity(sorted: number[], bandwidth: number, points?: number): DensityPoint[];
/** 一組資料 */
export interface BoxGroup {
    key: string;
    label: string;
    /** 由小到大排序的數值 */
    values: number[];
    /** 與 values 對應的原始資料 */
    rows: Record<string, any>[];
}
export interface GroupOptions {
    groupField: string;
    valueField: string;
    /** 組的順序與顯示文字；沒列到的組依出現順序接在後面 */
    groups?: {
        value: string;
        label?: string;
    }[];
}
/** 依組別欄位分組、濾掉不是數字的值、每組由小到大排序 */
export declare function groupValues(data: Record<string, any>[], o: GroupOptions): {
    groups: BoxGroup[];
    skipped: number;
};
/**
 * 「全部數值」模式的點要左右散開，才不會疊成一條線。
 * 用固定的偽亂數（依索引），每次重畫位置都一樣
 */
export declare function jitter(index: number): number;
/** 兩組的比較（b 相對於 a） */
export interface BoxCompare {
    /** 中位數差：b − a */
    medianDiff: number;
    /** 平均差：b − a */
    meanDiff: number;
    /** 四分位距倍數：b ÷ a；a 的四分位距為 0 時為 null */
    iqrRatio: number | null;
    /** 兩個箱子（Q1～Q3）有沒有重疊 */
    overlap: boolean;
}
/** 比較兩組的位置與離散程度 */
export declare function boxCompare(a: BoxStats, b: BoxStats): BoxCompare;
/** 大於或等於門檻的比例（0～1）；沒有資料時為 null */
export declare function shareAtLeast(values: readonly number[], threshold: number): number | null;
