/**
 * slope —— 斜率圖（SlopeChart）的計算
 *
 * 每個項目有「前」「後」兩個值，連成一條線：線往上是上升、往下是下降。
 * 這裡負責：方向與好壞判斷、數值範圍、兩側標籤的避讓（標籤擠在一起時往上下推開）。
 */
export interface SlopeDatum {
    name: string;
    /** 前期（左側）的值 */
    from: number | null | undefined;
    /** 本期（右側）的值 */
    to: number | null | undefined;
    /** 指定線的顏色（只在沒有好壞之分時使用） */
    color?: string;
}
export type SlopeDirection = 'up' | 'down' | 'flat';
export type SlopeTone = 'better' | 'worse' | 'neutral';
export interface SlopeItem {
    /** 在原始資料中的位置 */
    index: number;
    name: string;
    from: number;
    to: number;
    /** to - from */
    delta: number;
    /** 變化比例（from 為 0 時為 null） */
    pct: number | null;
    direction: SlopeDirection;
    /** 依 higherIsBetter 判斷是改善還是惡化；持平或沒有好壞之分時為 neutral */
    tone: SlopeTone;
    color?: string;
}
export interface SlopeOptions {
    /** true：上升是改善；false：下降是改善；null：只看方向，不分好壞 */
    higherIsBetter?: boolean | null;
    /** 變化量的絕對值小於等於這個值時算持平 */
    flatThreshold?: number;
}
/** 把資料整理成項目；前後任一個不是有限數值的項目略過 */
export declare function slopeItems(data: readonly SlopeDatum[], o?: SlopeOptions): SlopeItem[];
/** 數值範圍（兩端都納入）；全部相同時上下各放寬一點 */
export declare function slopeDomain(items: readonly SlopeItem[]): [number, number];
/**
 * 標籤避讓：每個標籤想放在 targets[i]（螢幕座標，往下增加），彼此至少相隔 gap，且落在 [lo, hi] 之內。
 * 重疊的標籤合成一群、整群以原本位置的平均為中心排開，再和前一群比較，直到不重疊。
 * 空間不夠放全部時，從 lo 開始依序排（最下面的會超出 hi）。
 * @returns 與 targets 同順序的位置
 */
export declare function spreadLabels(targets: readonly number[], gap: number, lo: number, hi: number): number[];
export interface SlopeSummary {
    up: number;
    down: number;
    flat: number;
    better: number;
    worse: number;
    /** 變化最大的上升與下降項目（依變化量） */
    maxUp: SlopeItem | null;
    maxDown: SlopeItem | null;
}
export declare function slopeSummary(items: readonly SlopeItem[]): SlopeSummary;
/** 變化最大的項目：gains 改善（不分好壞時為上升）、losses 惡化（或下降），各依變化量絕對值由大到小 */
export declare function slopeMovers(items: readonly SlopeItem[], n?: number): {
    gains: SlopeItem[];
    losses: SlopeItem[];
};
export interface SlopeSelectionStats {
    count: number;
    fromMean: number;
    toMean: number;
    /** toMean − fromMean */
    delta: number;
    /** 變化比例（fromMean 為 0 時 null） */
    pct: number | null;
}
/** 選取項目的前後平均 */
export declare function slopeSelectionStats(items: readonly SlopeItem[], names: readonly string[]): SlopeSelectionStats | null;
