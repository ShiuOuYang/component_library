/**
 * 一維條碼編碼（Code 128、Code 39）：純函式，輸出「黑白交替的模組寬度」
 *
 * 輸出的 widths 從第一條黑線開始，黑、白交替；每個數字是幾個模組寬（窄 = 1）。
 * 畫圖時把黑線畫出來、白的跳過即可（ChptBarcode 用 SVG 畫）。
 */
export type BarcodeFormat = 'code128' | 'code39';
export interface BarcodeResult {
    /** 黑白交替的模組寬度（第一個是黑線） */
    widths: number[];
    /** 總模組數（不含左右靜區） */
    modules: number;
    /** 實際印在條碼下方的文字（Code 39 加了檢查碼時包含檢查碼） */
    text: string;
}
export declare class BarcodeError extends Error {
    /** 無法編碼的字元（去重後） */
    readonly invalidChars: string[];
    constructor(message: string, invalidChars?: string[]);
}
/**
 * Code 128 的 107 個圖樣（值 0～105，106 是結束碼），每個數字是黑白交替的模組寬度。
 * 0～105 每個 6 段、共 11 模組；結束碼 7 段、共 13 模組。
 */
export declare const CODE128_PATTERNS: string[];
/**
 * Code 128 的符號值序列（含開始碼、檢查碼、結束碼）。
 * 自動切換字集：連續 4 個以上的數字（開頭或結尾 2 個以上）用 C（兩位一組，條碼短很多）。
 */
export declare function code128Values(text: string): number[];
export declare function encodeCode128(text: string): BarcodeResult;
/** Code 39 的字元表：9 段（黑白交替），1 為寬、0 為窄，每個字元 3 段寬 */
export declare const CODE39_PATTERNS: Record<string, string>;
/** Code 39 的 mod 43 檢查碼 */
export declare function code39CheckChar(text: string): string;
/**
 * Code 39：只有大寫英數與 - . 空白 $ / + %（小寫自動轉大寫）。
 * 前後加起訖符號 *；寬窄比 3:1；字元之間有一個窄的間隔。
 */
export declare function encodeCode39(input: string, options?: {
    checkDigit?: boolean;
    ratio?: number;
}): BarcodeResult;
export declare function encodeBarcode(text: string, format: BarcodeFormat, options?: {
    checkDigit?: boolean;
}): BarcodeResult;
