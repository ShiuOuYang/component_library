export type StackMode = 'absolute' | 'percent' | 'stream';
export interface StackPoint {
    /** 下緣、上緣（畫圖用的座標值） */
    y0: number;
    y1: number;
    /** 原始值（缺值為 0） */
    value: number;
    /** 佔該期總量的比例（總量為 0 時為 0） */
    share: number;
}
export interface StackLayer {
    key: string;
    points: StackPoint[];
    /** 各期合計 */
    total: number;
}
export interface AreaStackResult {
    keys: string[];
    /** 每期的 x 值 */
    xs: string[];
    /** 每期總量（只算顯示中的系列） */
    totals: number[];
    layers: StackLayer[];
    /** 數值軸範圍 */
    domain: [number, number];
}
/** 沒指定系列時：第一列所有數值欄位（x 欄位除外） */
export declare function stackKeys(data: readonly Record<string, any>[], xField: string): string[];
/**
 * 計算堆疊（負值與缺值視為 0）
 * - stream 用「最小擺動」的中線：每期總量的一半往下移，系列順序依原順序
 */
export declare function stackSeries(data: readonly Record<string, any>[], opts: {
    xField: string;
    keys: readonly string[];
    mode?: StackMode;
}): AreaStackResult;
/** 某系列佔比最高的一期（index）；全為 0 時為 -1 */
export declare function peakShare(layer: StackLayer): number;
/** 系列在整段期間的平均佔比（各期佔比的平均；總量為 0 的期略過） */
export declare function averageShare(layer: StackLayer, totals: readonly number[]): number;
export interface StackSpanItem {
    key: string;
    /** 這一段的合計 */
    total: number;
    /** 這一段的每期平均 */
    mean: number;
    /** 其他期的每期平均；選了全部期別時為 null */
    restMean: number | null;
    /** mean − restMean */
    diff: number | null;
}
export interface StackSpanSummary {
    periods: number;
    total: number;
    mean: number;
    restMean: number | null;
    /** 依與其他期的差異大小排序；沒有其他期時依平均排序 */
    items: StackSpanItem[];
}
/** 一段期間（含頭尾的索引）與其他期相比：總量與各系列的每期平均差多少；範圍不成立時為 null */
export declare function stackSpanSummary(stack: AreaStackResult, from: number, to: number): StackSpanSummary | null;
