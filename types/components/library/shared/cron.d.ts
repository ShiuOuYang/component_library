/**
 * Cron 表達式（5 欄：分 時 日 月 週）：解析、下次執行時間、可讀描述、與「每天 / 每週 / 每月」設定互轉。
 *
 * 支援：*、數字、範圍 a-b、清單 a,b、間隔 * / n 與 a-b/n、月份 JAN–DEC、星期 SUN–SAT（0 與 7 都是星期日）。
 * 日與週都有限制時，兩者符合其一即可（與 Vixie cron 相同）。
 */
export type CronFieldName = 'minute' | 'hour' | 'dom' | 'month' | 'dow';
export declare const CRON_FIELDS: CronFieldName[];
export interface CronParsed {
    minute: number[];
    hour: number[];
    dom: number[];
    month: number[];
    /** 0–6（7 已轉成 0） */
    dow: number[];
    /** 該欄是不是 *（決定日 / 週的 OR 規則） */
    any: Record<CronFieldName, boolean>;
    /** 原始的五欄 */
    parts: string[];
}
export type CronError = {
    field: CronFieldName | 'count';
    token: string;
};
/** 解析；錯誤時回傳哪一欄、哪個片段 */
export declare function parseCron(expr: string): CronParsed | {
    error: CronError;
};
export declare const isCronError: (r: CronParsed | {
    error: CronError;
}) => r is {
    error: CronError;
};
/** 從 from 之後（不含）的下 n 次執行時間（本地時間）；找不到（例如 2 月 30 日）時回傳較少筆 */
export declare function nextRuns(p: CronParsed, from: Date, n: number): Date[];
export type CronMode = 'minutes' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'custom';
export interface CronSimple {
    mode: CronMode;
    /** 每幾分鐘（minutes） */
    every: number;
    minute: number;
    hour: number;
    /** 星期（weekly，0 = 日） */
    weekdays: number[];
    /** 日（monthly） */
    days: number[];
}
export declare const DEFAULT_SIMPLE: CronSimple;
/** 表達式 → 簡易設定；看不出來時是 custom */
export declare function toSimple(expr: string): CronSimple;
/** 簡易設定 → 表達式（custom 回傳 null） */
export declare function fromSimple(s: CronSimple): string | null;
export interface CronTextLabels {
    everyMinute: string;
    everyNMinutes: (n: number) => string;
    everyNMinutesInHours: (n: number, hours: string) => string;
    atMinuteEveryHour: (m: number) => string;
    at: (times: string[]) => string;
    minutesOfHours: (minutes: string, hours: string) => string;
    everyDay: string;
    weekdays: (names: string[]) => string;
    monthDays: (days: string[]) => string;
    months: (names: string[]) => string;
    dayOrWeek: (dom: string, dow: string) => string;
    join: (parts: string[]) => string;
    weekdayNames: string[];
    monthNames: string[];
}
/** 數字清單縮成範圍：連續 3 個以上寫成 a–b（1,2,3,5 → ['1–3', '5']） */
export declare function compactList(values: number[], fmt?: (v: number) => string): string[];
export declare function describeCron(p: CronParsed, l: CronTextLabels): string;
