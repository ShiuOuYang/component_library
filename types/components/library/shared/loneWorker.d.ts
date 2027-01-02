/**
 * 單獨作業定時回報：作業人員每隔固定分鐘回報平安，
 * 超過回報時間進入寬限期，寬限期過後仍未回報即升級警報；也可以主動求救。
 */
export interface LoneAlarm {
    kind: 'overdue' | 'panic';
    at: number;
}
export interface LoneSession {
    id: string;
    name: string;
    location: string;
    startedAt: number;
    /** 回報間隔分鐘 */
    interval: number;
    /** 每次回報平安的時間 */
    checks: number[];
    alarms: LoneAlarm[];
    endedAt?: number;
    by?: string;
}
export type LoneState = 'ok' | 'due' | 'overdue' | 'panic' | 'ended';
/** 最後一次回報（或開始）時間 */
export declare function loneLastCheck(s: LoneSession): number;
/** 下次應回報時間 */
export declare function loneNextDue(s: LoneSession): number;
/** 距離應回報還有多少毫秒（已過為負數） */
export declare function loneRemaining(s: LoneSession, now?: number): number;
/** 目前狀態：求救優先；過了應回報時間在寬限期內為 due，超過為 overdue */
export declare function loneState(s: LoneSession, now?: number, graceMin?: number): LoneState;
/** 倒數或逾時顯示 m:ss（逾時前加 +） */
export declare function loneClock(ms: number): string;
export declare function nextLoneId(sessions: readonly LoneSession[], at?: number): string;
export type LoneRejectKind = 'noName' | 'noLocation' | 'notFound' | 'ended' | 'duplicate';
