/**
 * workPermit - 作業許可（ChptWorkPermit 使用，也可在後端做同樣的檢查）
 *
 * 動火、侷限空間、高架等危險作業開工前要開許可：逐項確認安全措施、
 * 氣體偵測讀值在範圍內、指派監視人，許可只在有效時間內生效，完工後關閉。
 */
export interface PermitCheck {
    id: string;
    label: string;
    hint?: string;
}
export interface GasLimit {
    /** 例如 O2、LEL、H2S、CO */
    id: string;
    label: string;
    unit: string;
    min?: number;
    max?: number;
}
export interface PermitTemplate {
    id: string;
    name: string;
    /** 開工前要確認的安全措施 */
    checks: PermitCheck[];
    /** 要偵測的氣體 */
    gases?: GasLimit[];
    /** 有效時數 */
    validHours: number;
    /** 需要監視人（火警監視、侷限空間外看守） */
    needWatcher?: boolean;
}
export interface PermitDraft {
    type: string;
    location: string;
    work: string;
    /** 已確認的安全措施 id */
    checks: string[];
    gas: Record<string, number | null | undefined>;
    watcher?: string;
}
export type PermitStatus = 'active' | 'closed';
export interface WorkPermit {
    id: string;
    type: string;
    location: string;
    work: string;
    checks: string[];
    gas: Record<string, number>;
    watcher?: string;
    applicant?: string;
    issuedAt: number;
    expiresAt: number;
    status: PermitStatus;
    closedAt?: number;
    closeNote?: string;
}
export type PermitState = 'active' | 'expiring' | 'expired' | 'closed';
export type PermitRejectKind = 'noTemplate' | 'noLocation' | 'noWork' | 'checksIncomplete' | 'noGas' | 'gasOut' | 'noWatcher' | 'unknown';
/** 讀值在範圍內 */
export declare function gasInRange(limit: GasLimit, value: number): boolean;
/** 範圍說明，例如 19.5–23.5 %、≤ 10 %LEL */
export declare function gasRangeText(limit: GasLimit): string;
/** 超出範圍的氣體 id */
export declare function gasFailures(template: PermitTemplate, gas: PermitDraft['gas']): string[];
/** 開許可前的檢查 */
export declare function checkPermitIssue(template: PermitTemplate | null | undefined, draft: PermitDraft): PermitRejectKind | null;
/** 到期時間 */
export declare function permitExpiresAt(template: PermitTemplate, issuedAt: number): number;
/** 許可目前的狀態；warnMinutes 內到期為 expiring */
export declare function permitState(permit: WorkPermit, now?: number, warnMinutes?: number): PermitState;
/** 剩幾分鐘（負數為逾時分鐘數） */
export declare function permitMinutesLeft(permit: WorkPermit, now?: number): number;
/** 下一個許可編號：PTW-YYMMDD-NN */
export declare function nextPermitId(permits: readonly WorkPermit[], at?: number): string;
/** 各狀態件數 */
export declare function permitCounts(permits: readonly WorkPermit[], now?: number, warnMinutes?: number): Record<PermitState, number>;
