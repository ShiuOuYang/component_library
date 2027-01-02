export interface FileFacts {
    /** 有沒有這張工作表 */
    hasSheet: (name: string) => boolean;
    /** 公式的這一段算出來是不是超過 15 位的條碼 */
    isLong: (part: string) => boolean;
}
/**
 * 換成檔案裡的寫法：
 *   - 函式名稱、省略的引數
 *   - 工作表名稱需要引號的加上去（=Q1!A1 的 Q1 也是格子的位址）；指著沒有的工作表是 #REF!
 *   - =COUNTIF(A:A,A1) 的 A1 是 18 位的條碼：Excel 的條件把它當成數字，只比前 15 位。寫成 A1&"*" 才照文字比
 */
export declare function excelNames(formula: string, { hasSheet, isLong }: FileFacts): string;
/**
 * 換掉在 Excel 裡會變樣的：
 *   =A1&"～"        → =TEXT(A1,"yyyy/m/d")&"～"
 *   =A1<"2026/3/1"  → =A1<DATE(2026,3,1)（Excel 的文字永遠比數字大）
 *
 * `lookOf`：公式的這一段（一格、一個函式）照文字用的話要套什麼格式：2026/2/1 是 yyyy/m/d。當成文字也不會變樣的是空的
 */
export declare function excelValues(formula: string, lookOf: (part: string) => string): string;
