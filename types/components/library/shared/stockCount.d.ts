/**
 * stockCount — 盤點差異計算
 *
 * 帳面數量（systemQty）和實盤數量比對：相符、容差內、盤盈（實盤多）、盤虧（實盤少）、未盤。
 * 容差可以給絕對數量（abs）或百分比（percent），兩個都給時任一符合就算容差內。
 */
export interface StockItem {
    /** 料號（唯一） */
    code: string;
    name?: string;
    /** 儲位 */
    location?: string;
    /** 帳面數量 */
    systemQty: number;
    unit?: string;
    /** 其他可以掃到這個料的條碼（箱碼、供應商料號） */
    barcodes?: string[];
}
/** 料號 → 實盤數量（null 或沒有表示未盤） */
export type StockCounts = Record<string, number | null | undefined>;
export interface StockTolerance {
    /** 差異絕對值不超過這個數量 */
    abs?: number;
    /** 差異不超過帳面數量的百分之幾 */
    percent?: number;
}
export type StockCountStatus = 'pending' | 'match' | 'within' | 'over' | 'short';
export interface StockVariance {
    status: StockCountStatus;
    /** 實盤 − 帳面；未盤為 null */
    diff: number | null;
    /** 差異百分比（帳面為 0 時：實盤也 0 為 0，否則 Infinity）；未盤為 null */
    percent: number | null;
}
/** 單一品項的差異 */
export declare function stockVariance(systemQty: number, counted: number | null | undefined, tolerance?: StockTolerance | null): StockVariance;
export interface StockCountSummary extends Record<StockCountStatus, number> {
    total: number;
    /** 已盤品項數 */
    counted: number;
    /** 超出容差（盤盈 + 盤虧）的品項數 */
    exceptions: number;
}
export declare function summarizeStockCount(items: readonly StockItem[], counts: StockCounts, tolerance?: StockTolerance | null): StockCountSummary;
/** 依料號或其他條碼找品項（不分大小寫、去掉前後空白） */
export declare function findStockItem(items: readonly StockItem[], code: string): StockItem | undefined;
