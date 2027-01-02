/**
 * 玫瑰圖（極座標面積圖、南丁格爾玫瑰圖）的資料整理與幾何。
 *
 * 每個扇形的角度一樣大，數值決定扇形「伸出去多遠」。適合有循環的類別：一天 24 小時、一週 7 天、一年 12 個月 ——
 * 「哪個時段特別多」一眼看出來，而且頭尾相接（23 時旁邊就是 0 時），不像長條圖被切成兩端。
 *
 * 半徑預設用平方根刻度（面積與數值成正比）：用線性時數值加倍、面積變四倍，大的扇形會被誇大。
 * 有 group 時同一扇形依組別往外堆疊（例如不良類型），一樣以累計值換算半徑。
 */
export interface PolarAreaDatum {
    /** 扇形（例如時段） */
    label: string;
    value: number | null | undefined;
    /** 堆疊的組別（例如不良類型）；不給時整個扇形一個顏色 */
    group?: string;
}
export interface PolarAreaPart {
    group: string;
    value: number;
    /** 堆疊起點與終點（累計值） */
    start: number;
    end: number;
}
export interface PolarAreaSector {
    label: string;
    index: number;
    /** 只含顯示中的組 */
    total: number;
    parts: PolarAreaPart[];
}
export interface PolarAreaResult {
    sectors: PolarAreaSector[];
    /** 出現過的組別（依 groupOrder，再依第一次出現） */
    groups: string[];
    /** 最大的扇形合計 */
    max: number;
}
export type PolarAreaScale = 'sqrt' | 'linear';
/**
 * 依扇形與組別加總（同一扇形、同一組別的多筆會相加）
 * @param order 扇形順序（例如 0～23 時）；資料裡沒有的扇形也會畫（值為 0）
 * @param hidden 隱藏的組（不算進合計與最大值）
 */
export declare function polarAreaSectors(data: readonly PolarAreaDatum[], o?: {
    order?: readonly string[];
    groupOrder?: readonly string[];
    hidden?: readonly string[];
    fallbackGroup?: string;
}): PolarAreaResult;
/** 累計值 → 半徑 */
export declare function polarRadius(value: number, max: number, inner: number, outer: number, scale?: PolarAreaScale): number;
/** 第 i 個扇形（共 n 個）的起訖角度（弧度，0 = 正上方、順時針） */
export declare function polarAngles(i: number, n: number, startAngle?: number): {
    a0: number;
    a1: number;
    mid: number;
};
/** 扇形外面的標籤每幾個畫一個：圓周上每個標籤至少要 minSpacing 像素 */
export declare function polarLabelStep(n: number, radius: number, minSpacing?: number): number;
/** 刻度（平方根刻度時取「好讀」的值，避免內圈擠在一起） */
export declare function polarTicks(max: number, count?: number): number[];
/** 連續區段（含兩端的索引），順時針從 start 到 end；end 小於 start 時跨過頭尾 */
export type PolarAreaRange = [number, number];
/** 區間內的索引（順時針）；超出範圍或不是整數時回傳空陣列 */
export declare function polarRangeIndices(range: readonly [number, number] | null | undefined, n: number): number[];
export interface PolarAreaRangeSummary {
    /** 起點與終點的區段名稱 */
    from: string;
    to: string;
    indices: number[];
    count: number;
    total: number;
    /** 佔全部的比例（0～1） */
    share: number;
    mean: number;
    /** 全部區段的平均 */
    overallMean: number;
    /** 比整體平均高（正）或低（負）的比例；整體平均為 0 時 null */
    vsAverage: number | null;
}
/** 選取區間的合計、佔比與平均（跟全部區段的平均比較） */
export declare function summarizePolarRange(sectors: readonly PolarAreaSector[], range: readonly [number, number] | null | undefined): PolarAreaRangeSummary | null;
