/** 平均值、有內容的幾格、數字幾格、最小值、最大值、加總 */
export type ExcelSummary = 'average' | 'count' | 'numbers' | 'min' | 'max' | 'sum';
/** 沒有指定時顯示的，跟 Excel 一樣 */
export declare const SUMMARY: readonly ExcelSummary[];
/** 選到的那幾格算出來的。跟 =SUM(範圍) 看的一樣：公式算出來的文字不是數字，打的日期跟數字混在一起時不算 */
export interface Summary {
    /** 有內容的幾格 */
    count: number;
    numbers: number;
    /** 錯誤值幾格 */
    errors: number;
    sum: number;
    min: number;
    max: number;
    /** 那些數字各是什麼格式（給 commonFormat） */
    formats: ReadonlySet<string>;
}
/** 下面的其中一項 */
export interface Stat {
    key: ExcelSummary | 'errors';
    text: string;
    /** 按一下複製的：數字照原本的，貼到格子裡還是數字；日期、時間照顯示的 */
    copy: string;
}
/**
 * 算一串數字的函式，照那些數字的格式，結果用什麼格式顯示。個數不是同一種東西，不用。
 * 日期、時間公式自己知道（見 formula/value.ts 的 Looked）
 */
export declare const LIST_FUNCTIONS: Record<string, (numFmt: string) => string>;
/** 照順序列出要顯示的；有內容的不到兩格就沒什麼好算的 */
export declare function statsOf({ count, numbers, errors, sum, min, max, formats }: Summary, keys: readonly ExcelSummary[]): Stat[];
