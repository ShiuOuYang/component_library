/**
 * 退料（ChptMaterialReturn）：工單結束或換線時，把線邊剩下的料退回倉庫。
 * 掃料捲／批號標籤 → 輸入剩餘數量 → 選退料原因；不良品退到隔離區，其他退回庫存。
 *
 * 所有函式都是純函式。
 */
export interface MaterialItem {
    /** 料捲或包裝序號 */
    id: string;
    part: string;
    name?: string;
    lot?: string;
    /** 發料數量 */
    issuedQty: number;
    unit?: string;
}
export interface ReturnReason {
    id: string;
    label: string;
    /** 退到隔離區（不良、待判） */
    quarantine?: boolean;
    /** 要填備註 */
    needsNote?: boolean;
}
export interface MaterialReturn {
    id: string;
    item: string;
    part: string;
    lot?: string;
    issuedQty: number;
    returnQty: number;
    /** 用掉的數量 = 發料 - 退料 */
    usedQty: number;
    unit?: string;
    reason: string;
    destination: 'stock' | 'quarantine';
    note?: string;
    at: number;
    by?: string;
}
export type ReturnQtyError = 'invalid' | 'zero' | 'over';
/** 退料數量檢查：不是數字或負數、等於 0、超過發料數量 */
export declare function checkReturnQty(issuedQty: number, qty: number): ReturnQtyError | null;
/** 這個料捲已經退過料的紀錄 */
export declare function findReturn(records: readonly MaterialReturn[], itemId: string): MaterialReturn | null;
export interface ReturnSummary {
    count: number;
    /** 退回庫存的筆數 */
    stock: number;
    /** 退到隔離區的筆數 */
    quarantine: number;
}
export declare function summarizeReturns(records: readonly MaterialReturn[], since?: number): ReturnSummary;
