/**
 * 七段顯示器的字形與排版
 *
 * 段位依慣例命名：
 *
 *    aaa
 *   f   b
 *    ggg
 *   e   c
 *    ddd  .
 *
 * 每個字元是一個 7 位元遮罩（bit 0 = a … bit 6 = g）。
 * 七段顯示器畫不出所有字母：K、M、V、W、X、Z 沒有可辨認的寫法，遇到時顯示空白。
 */
export type SegmentName = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g';
export declare const SEGMENT_NAMES: readonly SegmentName[];
/** 字元 → 段位遮罩；大小寫只有一種寫法的字母兩種都對應到同一個 */
export declare const SEGMENT_FONT: Readonly<Record<string, number>>;
/** 查字元的段位；找不到時試另一種大小寫，還是沒有就是空白（0） */
export declare function segmentsFor(char: string): number;
export type SegmentCell = {
    kind: 'digit';
    char: string;
    segments: number;
    dot: boolean;
} | {
    kind: 'colon';
    char: ':';
};
/**
 * 文字 → 顯示格：'.' 併到前一格的小數點（開頭的 '.' 自成一格），':' 是冒號格。
 * parseSegmentText('12:34') → 4 個數字格 + 1 個冒號格
 */
export declare function parseSegmentText(text: string): SegmentCell[];
/** 數字格的數量（不含小數點與冒號） */
export declare function segmentDigitCount(text: string): number;
export interface FormatSegmentOptions {
    /** 位數（數字格數）；不足時左邊補齊，太長時顯示全部 '-' */
    digits?: number;
    /** 數字的小數位數 */
    decimals?: number;
    /** 左邊補空白或 0（預設空白；負號留在最左邊） */
    pad?: 'blank' | 'zero';
}
/**
 * 數值 → 要顯示的文字（對齊到固定位數，像儀表一樣靠右）。
 * formatSegmentValue(3.14159, { digits: 4, decimals: 2 }) → ' 3.14'
 * formatSegmentValue(-7, { digits: 4, pad: 'zero' })      → '-007'
 * formatSegmentValue(123456, { digits: 4 })               → '----'（超出位數）
 */
export declare function formatSegmentValue(value: number | string | null | undefined, options?: FormatSegmentOptions): string;
