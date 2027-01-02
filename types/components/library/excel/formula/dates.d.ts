/**
 * 日期與時間（Excel 1900 日期系統）
 *
 * Excel 裡日期就是數字：1900-01-01 是 1，每過一天加 1，時間是小數部分（12:00 = 0.5）。
 * 所以 =B1-A1 就是相差天數、=A1+7 就是一週後，TEXT / 儲存格格式只決定「怎麼顯示」。
 *
 * ⚠️ Excel 為了相容 Lotus 1-2-3，把 1900 年當成閏年：序號 60 是不存在的 1900-02-29。
 *    1900-03-01 之後的序號因此都比「真實天數」多 1。這裡照 Excel 算，
 *    與 .xlsx 檔案、Excel 本身算出來的數字一致（例如 2026-09-28 = 46293）。
 */
/** 序號上限：9999-12-31 */
export declare const MAX_SERIAL = 2958465;
/** 年月日 → 序號。月、日可以超出範圍（DATE(2026,13,1) = 2027-01-01、DATE(2026,3,0) = 2026-02-28） */
export declare function dateToSerial(year: number, month: number, day: number): number | null;
export interface DateParts {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
    /** 0 = 星期日 */
    weekday: number;
}
/** 序號 → 年月日時分秒 */
export declare function serialToParts(serial: number): DateParts;
/** 時分秒 → 一天中的比例 */
export declare function timeToFraction(hour: number, minute: number, second: number): number;
/** 當地時間的「現在」序號 */
export declare function nowSerial(now?: Date): number;
/** 當地時間的「今天」序號 */
export declare function todaySerial(now?: Date): number;
/**
 * 日期、時間的文字 → 序號，和照它顯示的格式：2026/2/1 是 46054、`yyyy/m/d`。
 *
 * 月日不合法（2026-02-30）、不是日期的是 null —— 與 Excel 相同，不會滾到 3 月。
 */
export declare function readDate(text: string): {
    n: number;
    format: string;
} | null;
export declare function isLeapYear(y: number): boolean;
export declare function daysInMonth(y: number, m: number): number;
/** 加減月份，日期超過該月天數時貼齊月底（EDATE(2026-01-31, 1) = 2026-02-28） */
export declare const addMonths: (serial: number, months: number) => number | null;
/** 月底（EOMONTH） */
export declare const endOfMonth: (serial: number, months: number) => number | null;
/** 格式字串裡有日期 / 時間代碼（y、d、h、s，或 m 搭配前面幾種） */
export declare function isDateFormat(fmt: string): boolean;
/** 格式顯示的是哪一天，還是幾點、多久；一般的數字是 null。🔧 中括號裡的不看：原本 [Red]0 的 d 被當成日 */
export declare function dateKind(fmt: string): 'day' | 'time' | null;
/**
 * 依格式代碼顯示日期序號：yyyy / yy、m / mm（月）、d / dd、h / hh、m / mm（分：前面是 h 或後面是 s 時）、s / ss、
 * 以及引號包起來的字面文字（"年"）。與 Excel 一樣，m 是月還是分由前後文決定。
 *
 * 中括號裡的是累計：[h]:mm 不會每 24 小時歸零，三天的工時是 24:00，不是 00:00。
 */
export declare function formatSerial(serial: number, fmt: string): string;
