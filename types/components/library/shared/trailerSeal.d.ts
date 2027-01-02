/**
 * 貨櫃／貨車封條：出貨時登錄櫃號與封條號碼，到貨時比對櫃號、實際封條與封條是否完整。
 */
export type SealStatus = 'sealed' | 'verified' | 'exception';
export type SealIssueKind = 'trailer' | 'missing' | 'unexpected' | 'damaged';
export interface SealIssue {
    kind: SealIssueKind;
    /** missing / unexpected：封條號碼 */
    seal?: string;
    /** trailer：實際看到的櫃號 */
    found?: string;
}
export interface SealRecord {
    /** 出貨單號 */
    id: string;
    /** 櫃號或車號 */
    trailer: string;
    /** 上封時的封條號碼 */
    seals: string[];
    sealedAt: number;
    sealedBy?: string;
    /** 目的地 */
    destination?: string;
    status: SealStatus;
    checkedAt?: number;
    checkedBy?: string;
    /** 到貨時實際看到的封條 */
    found?: string[];
    issues?: SealIssue[];
}
/** 正規化封條或櫃號：去空白、轉大寫 */
export declare function sealNormalize(s: string): string;
/** 比對應有與實際封條 */
export declare function sealCompare(expected: readonly string[], found: readonly string[]): {
    missing: string[];
    unexpected: string[];
};
/** 到貨核對，回傳所有問題；沒有問題表示通過 */
export declare function sealVerify(record: Pick<SealRecord, 'trailer' | 'seals'>, check: {
    trailer: string;
    found: readonly string[];
    intact: boolean;
}): SealIssue[];
/** 封條是否已用在其他紀錄（封條為一次性） */
export declare function sealInUse(records: readonly SealRecord[], seal: string): SealRecord | undefined;
export type SealRejectKind = 'noTrailer' | 'noSeal' | 'sealUsed' | 'sealDuplicate' | 'trailerBusy' | 'notFound' | 'notSealed';
/** 下一個出貨單號：SH-年月日-流水號 */
export declare function nextSealRecordId(records: readonly SealRecord[], at?: number): string;
