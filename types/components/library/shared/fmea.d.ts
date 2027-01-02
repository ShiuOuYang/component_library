export type FmeaPriority = 'H' | 'M' | 'L';
export interface FmeaRatings {
    /** 嚴重度 1–10 */
    severity: number;
    /** 發生度 1–10 */
    occurrence: number;
    /** 偵測度 1–10（越難偵測越高） */
    detection: number;
}
export interface FmeaAction {
    id: string;
    /** 對策內容 */
    text: string;
    /** 負責人 */
    owner?: string;
    /** 期限（YYYY-MM-DD、epoch ms 或 Date） */
    due?: string | number | Date | null;
    /** 已完成 */
    done?: boolean;
}
export interface FmeaRow extends FmeaRatings {
    id: string;
    /** 製程步驟 / 功能 */
    item: string;
    /** 失效模式 */
    failureMode: string;
    /** 失效影響 */
    effect?: string;
    /** 失效原因 */
    cause?: string;
    /** 現行預防管制 */
    prevention?: string;
    /** 現行偵測管制 */
    detectionControl?: string;
    /** 特殊特性：CC 關鍵（安全 / 法規）、SC 重要 */
    special?: 'CC' | 'SC' | null;
    /** 改善對策 */
    actions?: FmeaAction[];
    /** 對策完成後的重新評分 */
    revised?: FmeaRatings | null;
}
/** 評分限制在 1–10 的整數（缺值當 1：未評分時不讓 RPN 變成 0 或 NaN） */
export declare function clampRating(v: unknown): number;
export declare function rpnOf(r: FmeaRatings): number;
export declare function actionPriority(r: FmeaRatings): FmeaPriority;
export type FmeaActionState = 'none' | 'open' | 'overdue' | 'done';
/**
 * 日期 → 當地日曆日的鍵（yyyymmdd）。只有日期的字串（YYYY-MM-DD）當成當地日期：
 * Date.parse 會把它當 UTC 午夜，台灣早上 8 點前會差一天。
 */
export declare function localDayKey(v: string | number | Date | null | undefined): number | null;
/** 對策是否逾期：未完成且期限早於 today 那天（期限當天不算逾期） */
export declare function actionOverdue(a: FmeaAction, today?: number | string | Date): boolean;
/** 一列的對策狀態：沒有對策 / 有未完成 / 有逾期 / 全部完成 */
export declare function actionState(row: FmeaRow, today?: number | string | Date): FmeaActionState;
export interface FmeaSummary {
    total: number;
    byPriority: Record<FmeaPriority, number>;
    /** RPN 達門檻的列數 */
    overThreshold: number;
    maxRpn: number;
    /** 未完成的對策數 */
    openActions: number;
    overdueActions: number;
    /** AP 為 H 但還沒有任何對策的列數（需要處理卻沒人處理） */
    highWithoutAction: number;
    /** 有重新評分的列，改善前後 RPN 合計 */
    rpnBefore: number;
    rpnAfter: number;
}
export declare function fmeaSummary(rows: FmeaRow[], options?: {
    threshold?: number;
    today?: number | string | Date;
}): FmeaSummary;
export type FmeaSortKey = 'none' | 'ap' | 'rpn' | 'severity';
/**
 * 排序（不改原陣列）。ap：先 AP、再嚴重度、再 RPN；rpn：RPN 由高到低；severity：嚴重度、再 RPN。
 * 同分維持原順序（穩定排序）。
 */
export declare function sortFmea(rows: FmeaRow[], key: FmeaSortKey): FmeaRow[];
export interface FmeaFilter {
    /** 只看這些 AP */
    priorities?: FmeaPriority[];
    /** 關鍵字：比對步驟、失效模式、影響、原因、管制與對策 */
    query?: string;
}
export declare function filterFmea(rows: FmeaRow[], filter: FmeaFilter): FmeaRow[];
/** 產生列 / 對策的 id（只在用戶端互動時呼叫，不影響 SSR） */
export declare function fmeaId(prefix?: string): string;
/** 新的一列（評分預設 5 / 5 / 5：中間值，提醒使用者要評，又不會被當成已經很安全） */
export declare function createFmeaRow(partial?: Partial<FmeaRow>): FmeaRow;
/** 一列的部分欄位換成新值（不可變更新） */
export declare function updateFmeaRow(rows: FmeaRow[], id: string, patch: Partial<FmeaRow>): FmeaRow[];
/** 匯出用的平面資料：每列一筆，對策合併成一格（換行分隔） */
export declare function fmeaExportRows(rows: FmeaRow[], formatDate?: (v: FmeaAction['due']) => string): Record<string, any>[];
