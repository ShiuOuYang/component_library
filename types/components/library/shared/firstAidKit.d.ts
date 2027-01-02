/**
 * 急救箱品項管理：每項有應備數量與效期，依現有數量與到期日判定
 * 缺少、即將到期、已過期；補充或盤點後留下紀錄。
 */
export interface FirstAidItem {
    id: string;
    name: string;
    /** 應備數量 */
    required: number;
    /** 目前數量 */
    qty: number;
    /** 單位 */
    unit?: string;
    /** 效期（時間戳）；無效期的耗材不填 */
    expires?: number;
    /** 新品保存天數；有值時可一鍵換新並重算效期 */
    shelfDays?: number;
}
export type FirstAidState = 'ok' | 'low' | 'soon' | 'expired';
export interface FirstAidKit {
    id: string;
    location: string;
    items: FirstAidItem[];
    /** 最近一次檢查時間 */
    checkedAt?: number;
    checkedBy?: string;
}
export interface FirstAidLog {
    id: string;
    kit: string;
    at: number;
    /** 品項 id → 補充數量（負數為取用） */
    changes: Record<string, number>;
    /** 更換效期的品項 */
    renewed?: string[];
    by?: string;
    note?: string;
}
/** 單一品項狀態；過期優先，其次缺少，再其次即將到期 */
export declare function firstAidState(item: FirstAidItem, now?: number, soonDays?: number): FirstAidState;
export interface FirstAidSummary {
    ok: number;
    low: number;
    soon: number;
    expired: number;
    /** 最早到期日 */
    nextExpiry: number | null;
    /** 需補充（缺少或過期）的品項與數量 */
    shopping: {
        item: FirstAidItem;
        qty: number;
    }[];
}
export declare function firstAidSummary(kit: FirstAidKit, now?: number, soonDays?: number): FirstAidSummary;
/** 剩餘天數（無條件進位）；無效期為 null */
export declare function firstAidDaysLeft(item: FirstAidItem, now?: number): number | null;
export declare function nextFirstAidLogId(logs: readonly FirstAidLog[], at?: number): string;
export type FirstAidRejectKind = 'badQty' | 'unknownItem' | 'noShelfLife';
