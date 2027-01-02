export interface ReprintReason {
    value: string;
    label: string;
    /** 要先把舊標籤掃回來（作廢）才能補印，例如破損、印錯 */
    returnLabel?: boolean;
    /** 這個原因一律要主管授權，例如遺失 */
    authorize?: boolean;
}
export interface ReprintEntry {
    serial: string;
    /** 時間（epoch 毫秒） */
    at: number;
    /** 原因（ReprintReason.value） */
    reason: string;
    /** 印出來的是第幾張（原始標籤為 1） */
    copy: number;
    operator?: string;
    /** 授權主管 */
    approver?: string;
    /** 舊標籤已掃回作廢 */
    returned?: boolean;
}
/** free 免授權、authorize 需要主管授權、blocked 已達上限 */
export type ReprintState = 'free' | 'authorize' | 'blocked';
export interface ReprintRule {
    /** 免授權可以補印幾次，預設 1 */
    free?: number;
    /** 最多補印幾次；0 不限，預設 3 */
    max?: number;
}
export interface ReprintCheck {
    serial: string;
    /** 已補印幾次 */
    count: number;
    /** 下一張是第幾張 */
    copy: number;
    state: ReprintState;
    /** 還可以免授權補印幾次 */
    remainingFree: number;
    /** 這個序號的補印紀錄（依時間） */
    entries: ReprintEntry[];
}
export declare function reprintEntries(history: readonly ReprintEntry[], serial: string): ReprintEntry[];
/** 查這個序號還能不能補印 */
export declare function checkReprint(history: readonly ReprintEntry[], serial: string, rule?: ReprintRule): ReprintCheck;
/** 這次補印要不要主管授權：免授權次數用完，或原因本身要授權 */
export declare function reprintNeedsAuthorization(check: ReprintCheck, reason?: ReprintReason | null): boolean;
export declare function normalizeReprintReasons(reasons: ReadonlyArray<string | ReprintReason>): ReprintReason[];
/** 依原因統計補印次數（看哪種原因最多） */
export declare function reprintByReason(history: readonly ReprintEntry[]): Record<string, number>;
