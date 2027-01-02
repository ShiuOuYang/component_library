/**
 * 首件放行（ChptFirstArticle）：開線、換線或換班時先做一件，作業員自主檢查後送檢，品保核准才放行量產。
 * 退回時重做再送；狀態完全由紀錄推算，同一份紀錄可以給線邊與品保兩個畫面共用。
 *
 * 所有函式都是純函式。
 */
export interface FirstArticleRecord {
    id: string;
    /** 放行對象，例如工單號或「線別-班別」 */
    key: string;
    kind: 'submit' | 'approve' | 'reject';
    at: number;
    /** 送檢人或判定人 */
    by?: string;
    /** 第幾次送檢 */
    attempt: number;
    /** 退回原因 */
    reason?: string;
    note?: string;
}
export type FirstArticleStatus = 'waiting' | 'submitted' | 'approved' | 'rejected';
export interface FirstArticleState {
    status: FirstArticleStatus;
    /** 已送檢次數 */
    attempts: number;
    /** 被退回次數 */
    rejects: number;
    last: FirstArticleRecord | null;
    /** 送檢到判定的時間（毫秒），尚未判定為 null */
    waitMs: number | null;
}
/** 這個放行對象的紀錄，舊到新 */
export declare function firstArticleHistory(records: readonly FirstArticleRecord[], key: string): FirstArticleRecord[];
export declare function firstArticleState(records: readonly FirstArticleRecord[], key: string): FirstArticleState;
/** 能不能做這個動作：送檢只能在等待或退回後；核准與退回只能在送檢後 */
export declare function canFirstArticle(state: FirstArticleState, kind: FirstArticleRecord['kind']): boolean;
