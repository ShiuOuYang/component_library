/**
 * 密碼強度評估（純函式，不碰 DOM）
 *
 * 分數 0–4（太弱 / 弱 / 普通 / 強 / 很強），依「猜中需要的嘗試次數」粗估：
 * - 字元集大小（有小寫 26、大寫 26、數字 10、符號 33）× 長度 → 位元數
 * - 常見密碼、連續字元（1234、abcd、qwer）、重複字元（aaa）會扣分並給提醒
 * - 未達最短長度最多「弱」
 *
 * 這是給使用者的即時回饋，不是安全保證；伺服器端仍要檢查（例如比對外洩密碼清單）。
 */
export type PasswordRequirement = 'lower' | 'upper' | 'digit' | 'symbol';
export type PasswordWarning = 'common' | 'sequence' | 'repeat' | 'short';
export interface PasswordRule {
    /** 識別值 */
    key: string;
    /** 顯示文字 */
    label?: string;
    /** 是否符合 */
    test: (value: string) => boolean;
}
export interface PasswordCheck {
    key: string;
    label?: string;
    met: boolean;
}
export interface PasswordStrengthResult {
    /** 0–4；空字串也是 0 */
    score: 0 | 1 | 2 | 3 | 4;
    /** 估算的位元數（扣分後） */
    bits: number;
    /** 規則檢查（長度 + requirements + 自訂規則） */
    checks: PasswordCheck[];
    /** 提醒 */
    warnings: PasswordWarning[];
    /** 規則全部符合且 score ≥ minScore */
    valid: boolean;
}
export interface PasswordStrengthOptions {
    /** 最短長度（預設 8） */
    minLength?: number;
    /** 必須包含的字元種類（預設小寫、大寫、數字） */
    requirements?: readonly PasswordRequirement[];
    /** 額外規則（例如不可包含帳號） */
    rules?: readonly PasswordRule[];
    /** valid 需要的最低分數（預設 2：普通） */
    minScore?: number;
    /** 額外的常見密碼 / 禁用字（例如公司名稱），不分大小寫 */
    blocklist?: readonly string[];
}
export declare function passwordStrength(value: string | null | undefined, options?: PasswordStrengthOptions): PasswordStrengthResult;
