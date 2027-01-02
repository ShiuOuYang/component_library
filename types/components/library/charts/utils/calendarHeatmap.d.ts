export interface CalendarDatum {
    /** 'YYYY-MM-DD' 或 Date */
    date: string | Date;
    value: number | null;
}
export interface CalendarCell {
    /** 'YYYY-MM-DD' */
    key: string;
    date: Date;
    /** 第幾週（欄） */
    col: number;
    /** 星期幾的列（0 = 一週的第一天） */
    row: number;
    value: number | null;
}
/** Date → 'YYYY-MM-DD'（本地時間） */
export declare function dateKey(d: Date): string;
/** 'YYYY-MM-DD' 或 Date → 本地時間當天 00:00；格式不對時為 null */
export declare function toDay(input: string | Date): Date | null;
export declare const addDays: (d: Date, n: number) => Date;
/** 這一天在一週裡的第幾列（weekStart 1 = 週一開始） */
export declare const weekRow: (d: Date, weekStart: 0 | 1) => number;
/** 資料 → 每天一個值（同一天有多筆時加總；null 的筆略過） */
export declare function valuesByDay(data: CalendarDatum[]): Map<string, number>;
/** 範圍：有給 start / end 用給的；否則取資料的最早與最晚；都沒有時為最近 12 週 */
export declare function calendarRange(data: CalendarDatum[], start?: string | Date | null, end?: string | Date | null, today?: Date): {
    start: Date;
    end: Date;
};
/** 版面：每天一格（欄 = 週、列 = 星期幾），以及每個月第一週的欄（放月份標籤） */
export declare function buildCalendar(start: Date, end: Date, weekStart: 0 | 1, values: Map<string, number>): {
    cells: CalendarCell[];
    weeks: number;
    months: Array<{
        col: number;
        date: Date;
    }>;
};
/**
 * 分級門檻：把 [min, max] 等分成 levels 級，回傳 levels - 1 個門檻。
 * 值 < thresholds[0] 為第 0 級，>= 最後一個門檻為最高級。
 */
export declare function evenThresholds(min: number, max: number, levels: number): number[];
/** 值落在第幾級（0 起算） */
export declare function levelOf(value: number, thresholds: number[]): number;
/** 第 i 級的範圍文字用的上下界（[下界, 上界)；第一級沒有下界、最後一級沒有上界） */
export declare function levelRange(i: number, thresholds: number[]): {
    from: number | null;
    to: number | null;
};
/** 一段日期的摘要（CalendarHeatmap 的區間選取） */
export interface CalendarRangeSummary {
    /** 'YYYY-MM-DD'（含） */
    start: string;
    end: string;
    /** 天數（含沒有資料的日子） */
    days: number;
    /** 有資料的天數 */
    dataDays: number;
    total: number;
    /** 有資料日子的平均；都沒有資料時為 null */
    mean: number | null;
    max: {
        date: string;
        value: number;
    } | null;
    min: {
        date: string;
        value: number;
    } | null;
}
/** 區間 [start, end]（'YYYY-MM-DD'，順序不拘）內格子的天數、合計、平均與最高 / 最低 */
export declare function summarizeRange(cells: CalendarCell[], start: string, end: string): CalendarRangeSummary;
/** 第 index 格之前 n 天（不含當天）有資料日子的平均；都沒有資料時為 null */
export declare function trailingMean(cells: CalendarCell[], index: number, n?: number): number | null;
