export interface AuditChange {
    /** 欄位 key */
    field: string;
    /** 欄位顯示名稱（不給時用元件的 fieldLabels 或 key） */
    label?: string;
    from?: unknown;
    to?: unknown;
}
export interface AuditEntry {
    id: string;
    /** 時間（epoch ms、ISO 字串或 Date） */
    at: number | string | Date;
    /** 操作者 */
    user: string;
    /** 動作：create / update / delete，或自訂字串 */
    action?: string;
    /** 對象（例如「配方 R-102」） */
    target?: string;
    changes?: AuditChange[];
    /** 備註 / 變更原因 */
    note?: string;
}
/** 依時間排序（不改原陣列）；同一時間維持原順序 */
export declare function sortAudit(entries: AuditEntry[], order?: 'asc' | 'desc'): AuditEntry[];
export interface AuditFilter {
    users?: string[];
    fields?: string[];
    /** 比對操作者、對象、動作、備註、欄位名稱與新舊值 */
    query?: string;
    /** 起訖日期（含當天；YYYY-MM-DD、epoch ms 或 Date） */
    from?: string | number | Date | null;
    to?: string | number | Date | null;
}
export declare function filterAudit(entries: AuditEntry[], filter: AuditFilter, labelOf?: (field: string) => string): AuditEntry[];
export interface AuditDay {
    /** yyyymmdd（當地日期） */
    key: number;
    /** YYYY-MM-DD */
    date: string;
    entries: AuditEntry[];
}
/** 依當地日期分組（保持傳入順序） */
export declare function groupAuditByDay(entries: AuditEntry[]): AuditDay[];
/** 出現過的操作者與欄位（依第一次出現的順序） */
export declare function auditUsers(entries: AuditEntry[]): string[];
export declare function auditFields(entries: AuditEntry[]): {
    field: string;
    label?: string;
}[];
/**
 * 某一筆紀錄「之後」的完整欄位值。
 * 先用每個欄位最早一筆變更的 from 當初始值，再依時間順序套用 to，直到 uptoId（含）。
 * uptoId 為 null 時回傳初始狀態（任何變更之前）。
 */
export declare function auditSnapshot(entries: AuditEntry[], uptoId: string | null): Record<string, any>;
export interface AuditDiffRow {
    field: string;
    a: unknown;
    b: unknown;
    changed: boolean;
}
/** 兩個快照逐欄位比較（欄位順序依 fields；不給時依 a、b 出現的順序） */
export declare function compareSnapshots(a: Record<string, any>, b: Record<string, any>, fields?: string[]): AuditDiffRow[];
export declare function sameValue(x: unknown, y: unknown): boolean;
