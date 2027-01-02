/**
 * rmaReceive - 客退品收貨（ChptRmaReceive 使用，也可在後端做同樣的檢查）
 *
 * 依 RMA 單收客戶退回的產品：有序號的逐台比對，沒有序號的依料號點數量；
 * 依出貨日判斷是否在保固內；RMA 單上沒有的（客戶寄錯）另外記錄為非預期品。
 * 日期一律是 YYYY-MM-DD。
 */
export interface RmaLine {
    /** 序號；沒有時依料號點數量 */
    serial?: string;
    part: string;
    /** 數量（沒有序號時才用，預設 1） */
    qty?: number;
    /** 出貨日（判斷保固） */
    shippedAt?: string;
}
export interface RmaOrder {
    rma: string;
    customer?: string;
    lines: RmaLine[];
    /** 保固天數 */
    warrantyDays?: number;
}
export type WarrantyStatus = 'in' | 'out' | 'unknown';
export interface RmaReceipt {
    id: string;
    /** 掃到的條碼 */
    code: string;
    serial?: string;
    part: string;
    /** 收貨時間（epoch 毫秒） */
    at: number;
    /** 故障現象代碼 */
    symptom?: string;
    warranty: WarrantyStatus;
    /** RMA 單上沒有 */
    unexpected?: boolean;
    by?: string;
}
export type RmaRejectKind = 'duplicate' | 'over' | 'notOnRma';
export interface RmaMatch {
    line: RmaLine;
    index: number;
    /** 依序號或依料號對到 */
    by: 'serial' | 'part';
}
export interface RmaProgress {
    /** 預期件數 */
    expected: number;
    /** 已收（RMA 單上的） */
    received: number;
    unexpected: number;
    /** 每一行已收幾件 */
    lines: {
        line: RmaLine;
        received: number;
        done: boolean;
    }[];
    complete: boolean;
}
/** 條碼對到 RMA 單的哪一行：先比序號，再比沒有序號的料號行 */
export declare function matchRmaLine(order: RmaOrder, code: string): RmaMatch | null;
/** 保固狀態：出貨日 + 保固天數（含當天）之前為保固內 */
export declare function warrantyStatus(shippedAt: string | undefined, today: string, warrantyDays: number): WarrantyStatus;
/** 收貨前的檢查；非預期品回傳 'notOnRma'（由呼叫端決定要不要收） */
export declare function checkRmaReceive(order: RmaOrder, receipts: readonly RmaReceipt[], code: string): RmaRejectKind | null;
/** 收貨進度 */
export declare function rmaProgress(order: RmaOrder, receipts: readonly RmaReceipt[]): RmaProgress;
