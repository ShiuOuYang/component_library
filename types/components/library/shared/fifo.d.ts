export interface FifoLot {
    lotId: string;
    /** 入庫或生產日期 */
    date: number | string | Date;
    /** 有效期限 */
    expiry?: number | string | Date | null;
    /** 剩餘數量 */
    qty: number;
    location?: string;
    unit?: string;
    /** 品質凍結，不能用 */
    hold?: boolean;
}
export type FifoRule = 'fifo' | 'fefo';
export type FifoStatus = 'ok' | 'skip' | 'expired' | 'hold' | 'empty' | 'unknown';
export interface FifoResult {
    status: FifoStatus;
    /** 掃到的批 */
    lot: FifoLot | null;
    /** 應該先用的批（status 為 skip 時） */
    older: FifoLot[];
    /** 目前建議用的批（可用清單第一個） */
    next: FifoLot | null;
}
/** 這一批過期了沒 */
export declare function isLotExpired(lot: FifoLot, now?: number): boolean;
/** 這一批可不可以用（有數量、沒凍結、沒過期） */
export declare function isLotAvailable(lot: FifoLot, now?: number): boolean;
/** 可用的批，依規則排好（該先用的在前） */
export declare function fifoQueue(lots: readonly FifoLot[], rule?: FifoRule, now?: number): FifoLot[];
/** 掃到 lotId 時檢查 */
export declare function checkFifo(lots: readonly FifoLot[], lotId: string, options?: {
    rule?: FifoRule;
    toleranceDays?: number;
    now?: number;
}): FifoResult;
