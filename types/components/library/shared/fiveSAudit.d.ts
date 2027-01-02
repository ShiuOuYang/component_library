/**
 * 5S 稽核：逐項打分、各類小計、總分與等級、和同區域上次稽核比較。
 */
export type FiveSCategory = 'sort' | 'setInOrder' | 'shine' | 'standardize' | 'sustain';
export declare const FIVE_S_CATEGORIES: readonly FiveSCategory[];
export interface FiveSItem {
    id: string;
    category: FiveSCategory;
    label: string;
    /** 評分標準說明 */
    hint?: string;
}
export interface FiveSGrade {
    /** 達到這個百分比（0–100）就是這個等級 */
    min: number;
    grade: string;
}
export declare const DEFAULT_FIVE_S_GRADES: readonly FiveSGrade[];
export interface FiveSScoreSum {
    score: number;
    max: number;
    /** 0–100，取一位小數 */
    pct: number;
}
export interface FiveSAuditRecord {
    id: string;
    area: string;
    at: number;
    auditor?: string;
    scores: Record<string, number>;
    /** 缺失說明（item id → 說明） */
    notes: Record<string, string>;
    score: number;
    max: number;
    pct: number;
    grade: string;
}
export type FiveSRejectKind = 'noArea' | 'incomplete' | 'noteRequired';
/** 各類小計（沒有項目的類別不列出） */
export declare function fiveSCategoryScores(items: readonly FiveSItem[], scores: Readonly<Record<string, number | undefined>>, maxScore?: number): Partial<Record<FiveSCategory, FiveSScoreSum>>;
/** 總分（沒打分的項目算 0） */
export declare function fiveSTotal(items: readonly FiveSItem[], scores: Readonly<Record<string, number | undefined>>, maxScore?: number): FiveSScoreSum;
/** 依百分比取等級 */
export declare function fiveSGrade(pct: number, grades?: readonly FiveSGrade[]): string;
/** 需要寫缺失說明的項目（分數 ≤ noteBelow 且沒寫） */
export declare function fiveSMissingNotes(items: readonly FiveSItem[], scores: Readonly<Record<string, number | undefined>>, notes: Readonly<Record<string, string | undefined>>, noteBelow?: number): string[];
/** 送出前檢查 */
export declare function checkFiveSAudit(area: string, items: readonly FiveSItem[], scores: Readonly<Record<string, number | undefined>>, notes: Readonly<Record<string, string | undefined>>, noteBelow?: number): FiveSRejectKind | null;
/** 同區域最近一次稽核（before 之前） */
export declare function lastFiveSAudit(audits: readonly FiveSAuditRecord[], area: string, before?: number): FiveSAuditRecord | null;
/** 下一個稽核單號：5S-年月日-流水號 */
export declare function nextFiveSId(audits: readonly FiveSAuditRecord[], at?: number): string;
