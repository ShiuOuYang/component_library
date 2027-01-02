/**
 * nearMiss - 虛驚事件回報（ChptNearMiss 使用，也可在後端做同樣的檢查）
 *
 * 現場人員回報「差點出事」的事件：地點、類別、嚴重度、經過與當下處置；
 * 依嚴重度給改善期限，追蹤 未處理 → 已改善 → 結案，逾期標示。
 */
export type NearMissSeverity = 'low' | 'medium' | 'high';
export type NearMissStatus = 'open' | 'actioned' | 'closed';
export interface NearMissCategory {
    id: string;
    label: string;
}
export interface NearMissDraft {
    location: string;
    category: string;
    severity: NearMissSeverity;
    description: string;
    /** 當下的處置 */
    immediate?: string;
    /** 匿名回報 */
    anonymous?: boolean;
}
export interface NearMissReport extends NearMissDraft {
    id: string;
    at: number;
    status: NearMissStatus;
    /** 改善期限 */
    dueAt: number;
    reporter?: string;
    /** 改善對策 */
    action?: string;
    actionAt?: number;
    closedAt?: number;
    closedBy?: string;
}
export interface NearMissSummary {
    open: number;
    actioned: number;
    closed: number;
    overdue: number;
    /** 未結案的嚴重事件 */
    high: number;
}
export type NearMissRejectKind = 'noLocation' | 'noCategory' | 'noDescription' | 'noAction' | 'notActioned' | 'unknown';
/** 各嚴重度的改善天數 */
export declare const DEFAULT_NEAR_MISS_DUE_DAYS: Readonly<Record<NearMissSeverity, number>>;
/** 改善期限：回報當天的結束再加上天數 */
export declare function nearMissDueAt(at: number, severity: NearMissSeverity, days?: Readonly<Record<NearMissSeverity, number>>): number;
/** 送出前的檢查 */
export declare function checkNearMiss(draft: Partial<NearMissDraft>, minLength?: number): NearMissRejectKind | null;
/** 逾期：還沒結案且超過期限（已改善待結案不算逾期） */
export declare function nearMissOverdue(report: NearMissReport, now?: number): boolean;
/** 剩幾天到期（負數為逾期天數） */
export declare function nearMissDaysLeft(report: NearMissReport, now?: number): number;
/** 統計 */
export declare function nearMissSummary(reports: readonly NearMissReport[], now?: number): NearMissSummary;
/** 下一個編號：NM-YYMMDD-NN（同一天流水號） */
export declare function nextNearMissId(reports: readonly NearMissReport[], at?: number): string;
/** 改變狀態前的檢查 */
export declare function checkNearMissStatus(report: NearMissReport | null | undefined, status: NearMissStatus, note?: string): NearMissRejectKind | null;
