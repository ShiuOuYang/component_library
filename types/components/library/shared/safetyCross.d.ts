/**
 * 安全十字：每天一格記錄當日最嚴重的安全事件，排成十字形月曆，並計算無災害天數。
 */
/** 由輕到重：無事件、虛驚、急救處理、需通報（醫療／限工）、失能傷害 */
export type SafetyLevel = 'safe' | 'nearMiss' | 'firstAid' | 'recordable' | 'lostTime';
export declare const SAFETY_LEVELS: readonly SafetyLevel[];
export interface SafetyDay {
    /** YYYY-MM-DD */
    date: string;
    level: SafetyLevel;
    note?: string;
}
/** 毫秒轉 YYYY-MM-DD（本地時間） */
export declare function safetyDateOf(ms: number): string;
/** YYYY-MM-DD 之間相差的天數（b - a） */
export declare function safetyDaysBetween(a: string, b: string): number;
/**
 * 十字形 7×7 格：上臂第 0–1 列第 2–4 欄、中段第 2–4 列整列、下臂第 5–6 列第 2–4 欄，
 * 依列由左到右填入 1 日到月底，其餘為 null。
 */
export declare function safetyCrossCells(year: number, month: number): (number | null)[];
/** 距上一次 levels 中任一等級事件的天數；沒有事件時從 since 起算，再沒有則為 null */
export declare function safetyDaysWithout(days: readonly SafetyDay[], levels: readonly SafetyLevel[], today: string, since?: string): number | null;
/** 某月各等級的天數 */
export declare function safetyMonthSummary(days: readonly SafetyDay[], year: number, month: number): Record<SafetyLevel, number>;
export type SafetyCrossRejectKind = 'future' | 'badDate';
