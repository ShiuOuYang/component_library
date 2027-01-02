import { type PasswordRequirement, type PasswordRule, type PasswordStrengthResult } from '../shared/passwordStrength';
type __VLS_Props = {
    /** 要評估的密碼 */
    value?: string | null;
    /** 元件根元素 id（給輸入框的 aria-describedby 用）；不設時自動產生 */
    id?: string;
    /** 最短長度 */
    minLength?: number;
    /** 必須包含的字元種類 */
    requirements?: PasswordRequirement[];
    /** 額外規則（例如不可包含帳號），label 會顯示在清單裡 */
    rules?: PasswordRule[];
    /** valid 需要的最低強度（0–4，預設 2：普通） */
    minScore?: number;
    /** 額外的禁用字（例如公司名稱、帳號），包含就視為常見密碼 */
    blocklist?: string[];
    /** 顯示規則清單 */
    showChecklist?: boolean;
    /** 顯示提醒 */
    showWarnings?: boolean;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    /** 目前的評估結果 */
    result: import("vue").ComputedRef<PasswordStrengthResult>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    change: (result: PasswordStrengthResult) => any;
    "update:valid": (valid: boolean) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onChange?: ((result: PasswordStrengthResult) => any) | undefined;
    "onUpdate:valid"?: ((valid: boolean) => any) | undefined;
}>, {
    value: string | null;
    minLength: number;
    id: string;
    rules: PasswordRule[];
    requirements: PasswordRequirement[];
    minScore: number;
    blocklist: string[];
    showChecklist: boolean;
    showWarnings: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
