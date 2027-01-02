/**
 * asnReceive - 進料收貨（ChptAsnReceive 使用，也可在後端做同樣的檢查）
 *
 * 供應商出貨前送來出貨通知（ASN）：哪些料號、各多少。收貨時逐箱掃標籤點收，
 * 依容許的多收 / 短收比例判斷每一行是否收齊，最後列出差異（短收、多收、破損）。
 */
export interface AsnLine {
    part: string;
    /** 通知數量 */
    qty: number;
    /** 品名 */
    name?: string;
    unit?: string;
}
export interface Asn {
    asn: string;
    supplier?: string;
    /** 採購單號 */
    po?: string;
    lines: AsnLine[];
}
export interface AsnReceipt {
    id: string;
    part: string;
    /** 這一箱的數量 */
    qty: number;
    /** 其中破損數量 */
    damaged?: number;
    lot?: string;
    at: number;
    by?: string;
}
export interface AsnTolerance {
    /** 可多收幾 %（預設 0） */
    over?: number;
    /** 可短收幾 %（預設 0） */
    under?: number;
}
export type AsnLineState = 'pending' | 'short' | 'ok' | 'over';
export interface AsnLineStatus {
    line: AsnLine;
    received: number;
    damaged: number;
    /** 收到 − 通知 */
    diff: number;
    state: AsnLineState;
    /** 還可以收多少（含多收容許） */
    room: number;
}
export type AsnRejectKind = 'notOnAsn' | 'overLimit';
/** 依料號找 ASN 行（不分大小寫） */
export declare function findAsnLine(asn: Asn, part: string): AsnLine | null;
/** 每一行的收貨狀態 */
export declare function asnLineStatus(asn: Asn, receipts: readonly AsnReceipt[], tol?: AsnTolerance): AsnLineStatus[];
/** 收一箱前的檢查：不在 ASN 上、超過多收容許 */
export declare function checkAsnReceive(asn: Asn, receipts: readonly AsnReceipt[], part: string, qty: number, tol?: AsnTolerance): AsnRejectKind | null;
/** 全部行都在容許範圍內（沒有待收、短收） */
export declare function asnComplete(asn: Asn, receipts: readonly AsnReceipt[], tol?: AsnTolerance): boolean;
/** 差異清單：數量不符或有破損的行 */
export declare function asnDiscrepancies(asn: Asn, receipts: readonly AsnReceipt[], tol?: AsnTolerance): AsnLineStatus[];
/** 預設的標籤解析：「料號|數量|批號」或「料號,數量,批號」，數量與批號可省略 */
export declare function parseAsnLabel(code: string): {
    part: string;
    qty?: number;
    lot?: string;
} | null;
