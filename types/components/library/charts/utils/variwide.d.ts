export type VariwideSort = 'none' | 'value-desc' | 'value-asc' | 'weight-desc' | 'area-desc';
export interface VariwideBar {
    /** 原始資料位置 */
    index: number;
    key: string;
    value: number;
    weight: number;
    /** 寬度起訖（累計寬度佔比，0–1） */
    x0: number;
    x1: number;
    /** 寬度佔比 */
    weightShare: number;
    /** 面積（value × weight） */
    area: number;
    /** 面積佔比（以面積絕對值合計） */
    areaShare: number;
    datum: Record<string, any>;
}
export interface VariwideLayout {
    bars: VariwideBar[];
    totalWeight: number;
    totalArea: number;
    /** 加權平均（Σ value × weight ÷ Σ weight）；沒有寬度時為 null */
    weightedMean: number | null;
}
export interface VariwideOptions {
    categoryField: string;
    valueField: string;
    weightField: string;
    sort?: VariwideSort;
}
/** 版面：略過數值不是數字、寬度不是正數的列 */
export declare function variwideLayout(data: readonly Record<string, any>[], opts: VariwideOptions): VariwideLayout;
/** 數值軸範圍：一定包含 0 與參考線；全部相同時給一點空間 */
export declare function variwideDomain(bars: readonly VariwideBar[], extra?: ReadonlyArray<number | null | undefined>): [number, number];
/** 面積最大（影響最大）的長條 */
export declare function largestArea(bars: readonly VariwideBar[]): VariwideBar | null;
export interface VariwideExcess {
    bar: VariwideBar;
    /** 降到參考值可減少的面積：(value − reference) × weight */
    excess: number;
    /** 佔目前總面積的比例 */
    share: number;
}
/** 超過參考值的長條，依可減少的面積由大到小 */
export declare function variwideExcess(layout: VariwideLayout, reference: number): VariwideExcess[];
export interface VariwideImprovement {
    /** 減少的面積 */
    reduction: number;
    /** 佔原本總面積的比例 */
    reductionShare: number;
    totalArea: number;
    weightedMean: number | null;
}
/** 試算：keys 裡超過參考值的長條都降到參考值後的總面積與加權平均（量不變；沒超過的不受影響） */
export declare function variwideImprove(layout: VariwideLayout, reference: number, keys: readonly string[]): VariwideImprovement;
