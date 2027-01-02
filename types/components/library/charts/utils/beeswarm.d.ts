export interface BeeswarmDatum {
    value: number | null | undefined;
    /** 組別（例如作業員、機台）；不給時全部算同一組 */
    group?: string;
    /** 這一筆的名稱（序號、批號），tooltip 與事件用 */
    label?: string;
    id?: string | number;
    /** 覆蓋這一點的顏色 */
    color?: string;
}
export interface BeeswarmSpec {
    lsl?: number | null;
    usl?: number | null;
}
export type BeeswarmStatus = 'ok' | 'low' | 'high';
export interface BeeswarmPoint {
    /** 在原始 data 的索引 */
    index: number;
    group: string;
    value: number;
    label: string;
    id?: string | number;
    color?: string;
    status: BeeswarmStatus;
}
export interface BeeswarmStats {
    n: number;
    mean: number;
    median: number;
    min: number;
    max: number;
    /** 低於 LSL / 高於 USL 的筆數（沒有規格時為 0） */
    below: number;
    above: number;
}
export interface BeeswarmGroup {
    name: string;
    /** 依數值由小到大 */
    points: BeeswarmPoint[];
    stats: BeeswarmStats | null;
}
export declare function beeswarmStatus(value: number, spec?: BeeswarmSpec): BeeswarmStatus;
export declare function beeswarmStats(points: readonly BeeswarmPoint[]): BeeswarmStats | null;
/**
 * 分組：非有限數值略過；組的順序依 order（沒列到的接在後面、依第一次出現的順序）
 * @param fallbackGroup 沒有 group 的資料歸到這一組
 */
export declare function beeswarmGroups(data: readonly BeeswarmDatum[], o?: {
    order?: readonly string[];
    spec?: BeeswarmSpec;
    fallbackGroup?: string;
}): BeeswarmGroup[];
/** 數值範圍：含所有資料與規格線；只有一個值時往兩側各撐開一點 */
export declare function beeswarmDomain(groups: readonly BeeswarmGroup[], extra?: readonly (number | null | undefined)[]): [number, number];
/**
 * 每一點離中線的偏移（像素）
 * @param positions 每一點在數值軸上的像素位置（不需排序）
 * @param radius 點的半徑
 * @param gap 點與點之間至少留的空隙
 * @returns 與 positions 同順序的偏移；正負交替往兩側長
 */
export declare function swarmOffsets(positions: readonly number[], radius: number, gap?: number): number[];
/**
 * 把每組的點排進固定寬度的帶子裡：放不下時把點縮小（最小 minRadius）；仍放不下就回報 overflow，
 * 超出的點壓在帶子邊緣；一組有幾千筆時改成依密度散開（呼叫端可以提示「點太多，建議改用直方圖或箱型圖」）。
 * @param groupPositions 每組的點在數值軸上的像素位置
 * @param maxOffset 帶子半寬
 */
export declare function fitSwarm(groupPositions: readonly (readonly number[])[], radius: number, maxOffset: number, minRadius?: number): {
    radius: number;
    offsets: number[][];
    overflow: boolean;
};
export interface BeeswarmRangeSummary {
    lo: number;
    hi: number;
    /** 落在 [lo, hi] 的點數與全部點數 */
    count: number;
    total: number;
    /** count / total（沒有點時為 0） */
    share: number;
    /** 每組落在範圍內的點數 */
    groups: {
        name: string;
        count: number;
        n: number;
    }[];
}
/** 數值範圍 [lo, hi]（含端點）內有幾個點，整體與各組 */
export declare function beeswarmRangeSummary(groups: readonly BeeswarmGroup[], lo: number, hi: number): BeeswarmRangeSummary;
export interface BeeswarmSelectionStats {
    count: number;
    mean: number;
    min: number;
    max: number;
    /** 超出規格的點數 */
    out: number;
}
/** 選取的點的統計；沒有點時為 null */
export declare function beeswarmSelectionStats(points: readonly BeeswarmPoint[]): BeeswarmSelectionStats | null;
