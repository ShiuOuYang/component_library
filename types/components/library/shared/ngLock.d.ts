/**
 * 連續不良鎖機（ChptNgLock）：站別判定結果的停線規則。
 *
 * 連續 N 件不良、或最近 W 件裡不良達 M 件就鎖機，要主管確認原因後才能繼續做，
 * 避免機台或來料有問題時一路做出整批不良。
 * 鎖機狀態完全由「這次解鎖後的紀錄」算出來，重新整理後把紀錄接回去仍然是鎖住的。
 */
export interface NgRecord {
    /** 判定結果 */
    ok: boolean;
    /** 時間（epoch 毫秒） */
    at: number;
    /** 序號、條碼 */
    code?: string;
    /** 不良原因 */
    reason?: string;
}
export interface NgLockRule {
    /** 連續幾件不良鎖機；0 不用這條 */
    consecutive?: number;
    /** 看最近幾件；0 不用這條 */
    window?: number;
    /** 最近 window 件裡不良達幾件鎖機 */
    maxNg?: number;
}
export type NgLockReason = 'consecutive' | 'rate';
export interface NgLockState {
    locked: boolean;
    /** 觸發的規則；兩條同時成立時以 consecutive 為主 */
    reason: NgLockReason | null;
    /** 結尾連續不良的件數 */
    streak: number;
    /** 最近 window 件的不良數與件數 */
    windowNg: number;
    windowSize: number;
    /** 再幾件不良就鎖機；沒有任何規則時為 null */
    remaining: number | null;
}
/** 結尾連續不良的件數 */
export declare function ngStreak(records: readonly NgRecord[]): number;
/** 最近 size 件的不良數 */
export declare function windowStats(records: readonly NgRecord[], size: number): {
    ng: number;
    total: number;
};
/**
 * 依規則判斷是否鎖機。只要曾經在某一件達到條件就算鎖住（之後的紀錄不會讓它自己解開），
 * 所以傳進來的應該是「上次解鎖之後」的紀錄。
 */
export declare function evaluateNgLock(records: readonly NgRecord[], rule: NgLockRule): NgLockState;
/** 解鎖後這一輪的良率（沒有紀錄為 null） */
export declare function runYield(records: readonly NgRecord[]): number | null;
