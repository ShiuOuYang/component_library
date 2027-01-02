/**
 * 格子圖（waffle chart）的格數分配與排列。
 *
 * 一張 10 × 10 的格子 = 100%：每一類佔幾格就塗幾格，比圓餅圖更容易數、也更容易比較小的比例
 * （「100 件裡 3 件報廢」一眼就看得出是 3 格）。給 total 時代表「目標」，沒塗滿的格子就是還沒達成的部分。
 *
 * 格數用最大餘數法（Hamilton）分配：先取整數部分，剩下的格子依小數部分由大到小補，總和一定剛好等於格數。
 * 有值但分到 0 格的類別會向格數最多的類別借 1 格，避免整類消失（圖例仍顯示真實比例）。
 */
export interface WaffleDatum {
    label: string;
    value: number | null | undefined;
    /** 覆蓋這一類的顏色 */
    color?: string;
}
export interface WaffleItem {
    /** 在原始 data 的索引；剩餘（未達成）那一類為 -1 */
    index: number;
    label: string;
    value: number;
    /** 佔總數的比例（0 ~ 1） */
    share: number;
    /** 分到的格數 */
    cells: number;
    color?: string;
    /** 剩餘（未達成）的部分 */
    remainder: boolean;
}
export interface WaffleResult {
    items: WaffleItem[];
    /** 計算比例用的總數 */
    total: number;
    /** 資料加總超過 total（此時以資料加總為準、沒有剩餘） */
    overflow: boolean;
}
export type WaffleDirection = 'row' | 'column';
/**
 * 最大餘數法：把 cells 格依比例分給 values，總和剛好等於 cells
 * @returns 與 values 同順序的格數；全部為 0 時回傳全 0
 */
export declare function allocateCells(values: readonly number[], cells: number, minOne?: boolean): number[];
/**
 * 各類的格數與比例
 * @param total 目標總數；給了且大於資料加總時，多出來的是「剩餘」一類（remainderLabel）
 */
export declare function waffleItems(data: readonly WaffleDatum[], o?: {
    total?: number | null;
    cells?: number;
    remainderLabel?: string;
}): WaffleResult;
/**
 * 第 k 格在格子裡的位置
 * row：由左到右、再往下一列；column：由上到下、再往右一欄
 */
export declare function waffleCellPosition(k: number, rows: number, cols: number, direction?: WaffleDirection): {
    row: number;
    col: number;
};
/** 每一格屬於哪一類（items 的索引）；剩下沒分到的格子為 -1 */
export declare function waffleCellOwners(items: readonly WaffleItem[], cells: number): number[];
