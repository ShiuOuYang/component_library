/**
 * 雙人覆核（ChptDualVerify）：作業員做完、簽名之後，由另一個人獨立覆核再簽名（四眼原則）。
 *
 * 覆核人要「自己」再讀一次數值（盲核：看不到作業員填的值），兩邊一致才算通過；
 * 數字欄位可以給容差，文字欄位比對時忽略空白與大小寫。
 * 所有函式都是純函式。
 */
import type { Operator } from './useOperator';
export interface DualVerifyField {
    id: string;
    /** 欄位名稱，例如「投料批號」「烘烤溫度」 */
    label: string;
    /** number 數字（預設）、text 文字（批號、條碼） */
    type?: 'number' | 'text';
    /** 單位 */
    unit?: string;
    /** 數字容差（絕對值）；兩人的值相差不超過它算一致 */
    tolerance?: number;
}
export interface DualVerifyItem {
    id: string;
    label: string;
}
export type DualVerifyValues = Record<string, string>;
export type DualVerifySignError = 'denied' | 'self' | 'role' | 'failed';
/** 正規化文字：去掉所有空白、轉大寫 */
export declare function normalizeEntry(value: string): string;
/** 單一欄位是否一致 */
export declare function sameEntry(field: DualVerifyField, a: string | undefined, b: string | undefined): boolean;
/** 兩人填的值哪些欄位不一致（回傳欄位 id） */
export declare function compareEntries(fields: readonly DualVerifyField[], performer: DualVerifyValues, checker: DualVerifyValues): string[];
/** 欄位是否都填了，而且數字欄位是數字 */
export declare function missingEntries(fields: readonly DualVerifyField[], values: DualVerifyValues): string[];
/** 覆核人是否可以覆核：不能是作業員本人；給了 roles 時職稱要在清單內 */
export declare function checkerAllowed(performer: Operator | null, checker: Operator, roles?: readonly string[]): 'ok' | 'self' | 'role';
