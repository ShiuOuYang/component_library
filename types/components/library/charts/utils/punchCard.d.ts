export interface PunchCardDatum {
    row: string;
    col: string | number;
    value: number | null | undefined;
}
export interface PunchCardCell {
    /** 列、欄的位置 */
    r: number;
    c: number;
    row: string;
    col: string;
    value: number;
}
export interface PunchCardGrid {
    rows: string[];
    cols: string[];
    /** rows × cols；沒有資料的格子為 0 */
    values: number[][];
    rowTotals: number[];
    colTotals: number[];
    total: number;
    max: number;
}
export interface PunchCardOrder {
    /** 列的順序；不給時依資料第一次出現 */
    rows?: readonly string[];
    /** 欄的順序；不給時依資料第一次出現（欄全是數字時由小到大） */
    cols?: readonly (string | number)[];
}
/** 建立格子：同一格有多筆時加總；負值、非數值略過；不在指定順序裡的列 / 欄略過 */
export declare function punchCardGrid(data: readonly PunchCardDatum[], o?: PunchCardOrder): PunchCardGrid;
/** 圓的半徑：面積和數值成正比；有值但很小時至少 minR，0 為 0 */
export declare function punchRadius(value: number, max: number, maxR: number, minR?: number): number;
/** 最大的一格（同值取先出現的） */
export declare function punchPeak(g: PunchCardGrid): PunchCardCell | null;
/** 圓點大小以誰的最大值為準：全部、該列、該欄 */
export type PunchSizeBy = 'all' | 'row' | 'col';
/** 每格的比較基準（那一格要跟哪個最大值比） */
export declare function punchScaleMax(g: PunchCardGrid, sizeBy?: PunchSizeBy): (r: number, c: number) => number;
/** 一塊格子（列、欄的位置，含頭尾） */
export interface PunchBlock {
    r0: number;
    r1: number;
    c0: number;
    c1: number;
}
export interface PunchBlockSummary {
    cells: number;
    total: number;
    /** 佔全部數值的比例 */
    share: number;
    /** 佔全部格子的比例 */
    cellShare: number;
    /** 平均每格是整體平均的幾倍（share ÷ cellShare）；合計為 0 時為 null */
    lift: number | null;
    /** 這一塊裡最大的一格 */
    peak: PunchCardCell | null;
}
/** 一塊格子的合計、佔比與集中程度；起訖不分先後，超出範圍的部分略過 */
export declare function punchBlockSummary(g: PunchCardGrid, b: PunchBlock): PunchBlockSummary;
export type PunchMove = 'left' | 'right' | 'up' | 'down' | 'rowStart' | 'rowEnd';
/** 鍵盤移動（停在邊界） */
export declare function punchStep(g: PunchCardGrid, r: number, c: number, move: PunchMove): {
    r: number;
    c: number;
};
/** 欄標籤要隔幾個寫一個才放得下 */
export declare function labelEvery(count: number, cellWidth: number, labelWidth: number): number;
