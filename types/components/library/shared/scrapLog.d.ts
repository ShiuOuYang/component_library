/**
 * scrapLog - 報廢登錄（ChptScrapLog 使用，也可在後端做同樣的計算）
 *
 * 現場報廢：掃料號、填數量與原因，依單位成本算出報廢金額；
 * 金額達門檻要主管核准。統計依原因排序（柏拉圖），找出最該改善的原因。
 */
export interface ScrapPart {
    /** 料號 */
    id: string;
    name: string;
    /** 單位成本 */
    unitCost: number;
    /** 單位，例如 pcs、kg */
    unit?: string;
}
export interface ScrapReason {
    code: string;
    label: string;
}
export interface ScrapEntry {
    /** 報廢單號 */
    id: string;
    at: number;
    part: string;
    qty: number;
    reason: string;
    cost: number;
    station?: string;
    remark?: string;
    by?: string;
    /** 核准人（金額達門檻時） */
    approvedBy?: string;
}
export interface ScrapDraft {
    part: string;
    qty: number | null;
    reason: string;
}
export interface ScrapReasonTotal {
    reason: string;
    qty: number;
    cost: number;
    /** 佔總金額百分比 */
    pct: number;
    /** 累計百分比 */
    cumPct: number;
}
export interface ScrapTotals {
    count: number;
    qty: number;
    cost: number;
    /** 依金額由大到小 */
    byReason: ScrapReasonTotal[];
}
export type ScrapRejectKind = 'unknownPart' | 'noQty' | 'noReason' | 'needApproval' | 'notApprover';
/** 依料號找料（不分大小寫） */
export declare function findScrapPart(parts: readonly ScrapPart[], code: string): ScrapPart | null;
/** 報廢金額 */
export declare function scrapCost(part: ScrapPart, qty: number): number;
/** 金額達門檻要核准（門檻 0 或沒給表示不用） */
export declare function needsScrapApproval(cost: number, threshold?: number): boolean;
/** 登錄前的檢查；approver 在金額達門檻時必填，approvers 有給時要在名單內 */
export declare function checkScrapEntry(parts: readonly ScrapPart[], reasons: readonly ScrapReason[], draft: ScrapDraft, opts?: {
    threshold?: number;
    approver?: string;
    approvers?: readonly string[];
}): ScrapRejectKind | null;
/** 合計與依原因的柏拉圖 */
export declare function scrapTotals(entries: readonly ScrapEntry[]): ScrapTotals;
/** 下一個報廢單號：SC-YYMMDD-NNN */
export declare function nextScrapId(entries: readonly ScrapEntry[], at?: number): string;
/** 金額加千分位 */
export declare function formatScrapMoney(n: number): string;
