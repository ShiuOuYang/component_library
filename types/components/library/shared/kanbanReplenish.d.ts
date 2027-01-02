/**
 * 看板補料（ChptKanbanReplenish）：線邊料箱空了，掃箱上的看板卡發出補料需求；
 * 倉庫送到時再掃一次（或按送達）結案。超過補料時限（leadTime）還沒送到算逾期。
 *
 * 同一張卡有未結案的需求時不重複叫料。所有函式都是純函式。
 */
export interface KanbanCard {
    /** 看板卡號（條碼內容） */
    id: string;
    /** 料號 */
    part: string;
    /** 品名 */
    name?: string;
    /** 每箱數量 */
    qty?: number;
    /** 線邊位置 */
    location?: string;
}
export interface ReplenishRequest {
    /** 需求編號 */
    id: string;
    cardId: string;
    /** 叫料時間（epoch 毫秒） */
    at: number;
    status: 'open' | 'delivered' | 'cancelled';
    /** 送達時間 */
    deliveredAt?: number;
    /** 叫料人 */
    by?: string;
    /** 送料人 */
    deliveredBy?: string;
}
export type ReplenishState = 'waiting' | 'late' | 'delivered' | 'cancelled';
export declare function findCard(cards: readonly KanbanCard[], code: string): KanbanCard | null;
/** 這張卡未結案的需求 */
export declare function openRequest(requests: readonly ReplenishRequest[], cardId: string): ReplenishRequest | null;
export declare function replenishState(req: ReplenishRequest, now: number, leadTime: number): ReplenishState;
/** 未結案的需求，最早叫料的在前 */
export declare function openRequests(requests: readonly ReplenishRequest[]): ReplenishRequest[];
export interface ReplenishSummary {
    open: number;
    late: number;
    delivered: number;
    /** 已送達的平均補料時間（毫秒）；沒有時為 null */
    avgLeadMs: number | null;
}
export declare function summarizeReplenish(requests: readonly ReplenishRequest[], now: number, leadTime: number): ReplenishSummary;
