/**
 * consumableIssue - 耗材領用（ChptConsumableIssue 使用，也可在後端做同樣的檢查）
 *
 * 手套、刀片、烙鐵頭、擦拭布等耗材依人員、依期間（班別或天）限量領用；
 * 有些耗材要以舊換新（繳回用完的才能領新的）。
 */
export interface Consumable {
    /** 耗材條碼 */
    code: string;
    name: string;
    /** 單位 */
    unit?: string;
    /** 每人每期間可領數量；不給為不限 */
    quota?: number;
    /** 要以舊換新 */
    exchange?: boolean;
}
export interface IssueRecord {
    id: string;
    code: string;
    /** 領用人 */
    person: string;
    qty: number;
    /** 領用時間（epoch 毫秒） */
    at: number;
    /** 已繳回舊品 */
    returnedOld?: boolean;
}
export type IssueRejectKind = 'unknown' | 'person' | 'quota';
/** 依條碼找耗材（不分大小寫） */
export declare function findConsumable(items: readonly Consumable[], code: string): Consumable | null;
/** 某人在期間內領了多少 */
export declare function issuedQty(records: readonly IssueRecord[], person: string, code: string, since?: number): number;
/** 還可以領多少；不限量為 null */
export declare function quotaLeft(item: Consumable, records: readonly IssueRecord[], person: string, since?: number): number | null;
/** 領用前的檢查 */
export declare function checkIssue(items: readonly Consumable[], records: readonly IssueRecord[], req: {
    person: string;
    code: string;
    qty?: number;
    since?: number;
}): IssueRejectKind | null;
/** 期間內各耗材的領用量與人數 */
export declare function summarizeIssues(records: readonly IssueRecord[], since?: number): {
    code: string;
    qty: number;
    people: number;
}[];
