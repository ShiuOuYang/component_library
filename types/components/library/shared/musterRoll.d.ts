/**
 * 緊急疏散點名：疏散開始時鎖定在場名單，到集合點逐一確認；
 * 未到的人列出最後所在區域供搜救，全部到齊或宣告結束時停止計時。
 */
export type MusterStatus = 'missing' | 'safe' | 'away';
export interface MusterPerson {
    id: string;
    name: string;
    /** 所屬區域或最後刷卡位置 */
    area?: string;
}
export interface MusterMark {
    status: Exclude<MusterStatus, 'missing'>;
    at: number;
    /** 回報集合點 */
    point?: string;
    by?: string;
}
export interface MusterDrill {
    id: string;
    startedAt: number;
    endedAt?: number;
    /** 疏散開始時鎖定的在場名單 */
    roster: MusterPerson[];
    marks: Record<string, MusterMark>;
    /** 是否為演練 */
    drill?: boolean;
    reason?: string;
}
export interface MusterSummary {
    total: number;
    safe: number;
    away: number;
    missing: number;
    /** 已確認（safe + away）比例 0–1 */
    ratio: number;
    done: boolean;
    /** 全員確認所花毫秒；未完成為 null */
    clearMs: number | null;
}
export declare function musterStatus(drill: MusterDrill, id: string): MusterStatus;
export declare function musterSummary(drill: MusterDrill): MusterSummary;
/** 依名稱、工號或區域找人（不分大小寫） */
export declare function findMusterPerson(roster: readonly MusterPerson[], query: string): MusterPerson[];
/** 未到人員依區域分組 */
export declare function missingByArea(drill: MusterDrill, noArea?: string): {
    area: string;
    people: MusterPerson[];
}[];
/** 經過時間 mm:ss（超過一小時為 h:mm:ss） */
export declare function musterElapsed(ms: number): string;
export declare function nextMusterId(drills: readonly MusterDrill[], at?: number): string;
export type MusterRejectKind = 'noRoster' | 'notStarted' | 'notFound' | 'ambiguous' | 'already';
