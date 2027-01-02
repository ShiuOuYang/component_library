/**
 * patrolRoute - 巡邏打點（ChptPatrolRoute 使用，也可在後端做同樣的檢查）
 *
 * 巡邏路線上的檢查點各貼一張標籤（條碼或 NFC）。巡邏時依序掃描，
 * 每一點記錄正常或異常（異常要寫說明），最後列出漏掉的點與異常。
 */
export interface PatrolCheckpoint {
    id: string;
    name: string;
    /** 區域 */
    area?: string;
    /** 這一點要看什麼 */
    hint?: string;
}
export interface PatrolHit {
    checkpoint: string;
    at: number;
    ok: boolean;
    /** 異常說明 */
    remark?: string;
    by?: string;
}
export type PatrolPointState = 'done' | 'abnormal' | 'next' | 'pending' | 'skipped';
export interface PatrolProgress {
    done: number;
    total: number;
    abnormal: number;
    /** 下一個要掃的點（依序模式：路線順序上第一個還沒掃的點） */
    next: PatrolCheckpoint | null;
    /** 在已掃的點之前、卻沒有掃到的點 */
    skipped: PatrolCheckpoint[];
    complete: boolean;
}
export interface PatrolResult {
    hits: PatrolHit[];
    missing: PatrolCheckpoint[];
    abnormal: PatrolHit[];
    /** 第一點到最後一點的分鐘數 */
    minutes: number;
}
export type PatrolRejectKind = 'unknown' | 'duplicate' | 'outOfOrder';
/** 依代碼找檢查點（不分大小寫） */
export declare function findCheckpoint(points: readonly PatrolCheckpoint[], code: string): PatrolCheckpoint | null;
/** 每一點的狀態 */
export declare function patrolPointStates(points: readonly PatrolCheckpoint[], hits: readonly PatrolHit[]): PatrolPointState[];
/** 巡邏進度 */
export declare function patrolProgress(points: readonly PatrolCheckpoint[], hits: readonly PatrolHit[]): PatrolProgress;
/** 掃描前的檢查；ordered 時只能掃下一點 */
export declare function checkPatrolHit(points: readonly PatrolCheckpoint[], hits: readonly PatrolHit[], code: string, ordered?: boolean): PatrolRejectKind | null;
/** 巡邏結果：漏掉的點、異常、花了幾分鐘 */
export declare function patrolResult(points: readonly PatrolCheckpoint[], hits: readonly PatrolHit[]): PatrolResult;
