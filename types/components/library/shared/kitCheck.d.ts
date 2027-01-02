export interface KitItem {
    /** 料號（掃到的條碼和它相同就算這一項） */
    code: string;
    /** 顯示名稱 */
    name?: string;
    /** 數量，預設 1 */
    qty?: number;
    /** 條碼規則（* 為萬用字元），例如 'ADP-65W-*' 有序號的配件 */
    pattern?: string;
}
export interface KitScan {
    /** 掃到的條碼 */
    code: string;
    /** 對應的配件料號 */
    item: string;
    at: number;
}
export interface KitUnit {
    id: string;
    /** 主機序號；沒有要求時為 '' */
    serial: string;
    /** 掃到的配件 */
    scans: KitScan[];
    /** 齊套時間 */
    at: number;
    by?: string;
}
export type KitRejectKind = 'unknown' | 'over' | 'duplicate';
export interface KitItemProgress {
    item: KitItem;
    need: number;
    got: number;
    done: boolean;
}
/** 掃到的條碼對應哪一項配件：先比料號，再比條碼規則；沒有為 null */
export declare function matchKitItem(items: readonly KitItem[], code: string): KitItem | null;
/** 每一項的進度 */
export declare function kitProgress(items: readonly KitItem[], scans: readonly KitScan[]): KitItemProgress[];
/** 全部齊套 */
export declare function kitComplete(items: readonly KitItem[], scans: readonly KitScan[]): boolean;
/**
 * 掃一個配件前的檢查：
 * - unknown：不在配件清單
 * - over：這一項已經夠了
 * - duplicate：有條碼規則（有序號）的配件，同一個條碼掃第二次
 */
export declare function checkKitScan(items: readonly KitItem[], scans: readonly KitScan[], code: string): KitRejectKind | null;
/** 已包的台數與配件總數 */
export declare function summarizeKits(units: readonly KitUnit[], since?: number): {
    units: number;
    scans: number;
};
