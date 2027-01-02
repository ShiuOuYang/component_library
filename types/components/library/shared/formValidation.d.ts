/**
 * 表單驗證規則（純函式，ChptForm 用，也可以單獨使用）
 *
 * 一個欄位可以有多條規則，依序檢查，回傳第一個錯誤訊息。
 * 沒有填的欄位只檢查 required —— 選填欄位留白不該出現「格式錯誤」。
 *
 * 預設訊息來自語系檔（ChptLocale.validation）；ChptFormItem 會傳入目前 ChptConfigProvider
 * 的語系，單獨呼叫時不傳就是繁中。
 */
import { type ChptLocale } from './locale';
export type ValidationMessages = ChptLocale['validation'];
export interface FormRule {
    /** 必填（空字串、只有空白、null、undefined、空陣列都算沒填） */
    required?: boolean;
    /** 內建格式 */
    type?: 'email' | 'url' | 'number' | 'integer';
    /** 字串 / 陣列：最短長度；數字：最小值 */
    min?: number;
    /** 字串 / 陣列：最長長度；數字：最大值 */
    max?: number;
    /** 正規式 */
    pattern?: RegExp;
    /**
     * 自訂驗證：通過回傳 true（或空字串），失敗回傳錯誤訊息。可以是 async（例如查帳號是否重複）。
     * 第二個參數是整份表單資料，用來比對「確認密碼」這類跨欄位規則。
     */
    validator?: (value: unknown, model: Record<string, any>) => true | string | Promise<true | string>;
    /** 錯誤訊息；不給時用預設訊息 */
    message?: string;
    /** 何時檢查：離開欄位（預設）或值一改變就檢查 */
    trigger?: 'blur' | 'change';
}
export type FormRules = Record<string, FormRule | FormRule[]>;
export declare function isEmptyValue(v: unknown): boolean;
/** 檢查一條規則；通過回傳 ''，失敗回傳訊息 */
export declare function checkRule(rule: FormRule, value: unknown, model: Record<string, any>, label?: string, messages?: ValidationMessages): Promise<string>;
/** 依序檢查多條規則，回傳第一個錯誤；trigger 指定時只檢查該時機的規則 */
export declare function validateValue(rules: FormRule[], value: unknown, model: Record<string, any>, options?: {
    label?: string;
    trigger?: 'blur' | 'change';
    messages?: ValidationMessages;
}): Promise<string>;
/** 以 "a.b.c" 路徑讀取巢狀欄位 */
export declare function getByPath(obj: unknown, path: string): unknown;
/** 以 "a.b.c" 路徑寫入巢狀欄位（中間層不存在時不寫） */
export declare function setByPath(obj: Record<string, any>, path: string, value: unknown): void;
export declare function toRuleList(rules: FormRule | FormRule[] | undefined): FormRule[];
