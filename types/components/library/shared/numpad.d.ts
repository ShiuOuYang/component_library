/** 數字鍵盤上的按鍵 */
export type NumpadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'negate' | 'backspace' | 'clear';
export interface NumpadBufferOptions {
    /** 最多幾位小數；0 = 只能整數（小數點鍵無效） */
    precision?: number;
    /** 可以輸入負數（負號鍵有效） */
    allowNegative?: boolean;
    /** 最多幾位數字（不含負號與小數點）；預設 15（再多 JS number 就不精確了） */
    maxDigits?: number;
}
/** 這個按鍵是不是數字 0–9 */
export declare const isDigitKey: (key: string) => key is Exclude<NumpadKey, "." | "negate" | "backspace" | "clear">;
/**
 * 在目前的文字上按一個鍵，回傳新的文字；按了沒有作用（超過位數、重複小數點…）時回傳原文字。
 *   - 開頭的 0 會被取代：「0」按 5 →「5」；「-0」按 5 →「-5」
 *   - 空白時按小數點 →「0.」
 *   - 負號鍵切換開頭的「-」（空白時也可以先按負號）
 */
export declare function applyNumpadKey(text: string, key: NumpadKey, options?: NumpadBufferOptions): string;
/** 文字 → 數字；空白、只有負號或小數點時為 null。「12.」為 12，「-0」為 0 */
export declare function parseNumpad(text: string): number | null;
/** 數字 → 開始編輯時的文字（不補零：5 → 「5」，即使 precision 是 2） */
export declare function numpadText(value: number | null | undefined): string;
/** 範圍檢查：小於 min 為 'below'、大於 max 為 'above'，在範圍內為 null */
export declare function numpadRangeError(value: number, min?: number, max?: number): 'below' | 'above' | null;
/**
 * 實體鍵盤的 key → 數字鍵盤的按鍵（沒有對應時為 null）。
 * 逗號也當小數點（有些語系的數字鍵盤小數點鍵送出的是逗號）。
 */
export declare function numpadKeyFromKeyboard(key: string): NumpadKey | null;
