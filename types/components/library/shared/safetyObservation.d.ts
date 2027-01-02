/**
 * 安全行為觀察（BBS）：依類別記錄觀察到的安全與不安全行為次數，算出安全行為比例，找出最需要加強的類別。
 */
export interface SoCategory {
    id: string;
    label: string;
}
export interface SoCount {
    safe: number;
    atRisk: number;
}
export interface SoRecord {
    id: string;
    at: number;
    area: string;
    task: string;
    counts: Record<string, SoCount>;
    /** 有當場給回饋 */
    feedback: boolean;
    note: string;
    by?: string;
}
export type SoRejectKind = 'noArea' | 'noObservation' | 'noNote';
/** 預設類別的 id（名稱來自語系 safetyObservation.defaultCategories） */
export declare const DEFAULT_SO_CATEGORIES: readonly ["ppe", "position", "tools", "procedure", "housekeeping"];
export type DefaultSoCategoryId = (typeof DEFAULT_SO_CATEGORIES)[number];
/** 合計與安全比例（0–1；沒有觀察時為 null） */
export declare function soTotals(counts: Record<string, Partial<SoCount>>): SoCount & {
    pct: number | null;
};
export declare function checkSoCard(area: string, counts: Record<string, Partial<SoCount>>, note: string): SoRejectKind | null;
export interface SoSummary {
    cards: number;
    safe: number;
    atRisk: number;
    pct: number | null;
    /** 各類別合計與比例 */
    byCategory: Record<string, SoCount & {
        pct: number | null;
    }>;
    /** 不安全行為最多的類別；沒有不安全行為時為 null */
    worst: string | null;
    /** 有給回饋的比例 */
    feedbackPct: number | null;
}
/** 彙總 since 之後的觀察卡 */
export declare function soSummary(records: readonly SoRecord[], categories: readonly string[], since?: number): SoSummary;
/** 下一個觀察卡編號：SO-年月日-流水號 */
export declare function nextSoId(records: readonly SoRecord[], at?: number): string;
