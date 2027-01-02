import type { Operator } from '../shared/useOperator';
import { type DualVerifyField, type DualVerifyItem, type DualVerifySignError, type DualVerifyValues } from '../shared/dualVerify';
export interface DualVerifyContext {
    /** performer 作業員簽名、checker 覆核人簽名 */
    step: 'performer' | 'checker';
    action: string;
    /** scan 刷卡、manual 輸入後按簽名 */
    method: 'scan' | 'manual';
}
export interface DualVerifyResult {
    action: string;
    performer: Operator;
    checker: Operator;
    performedAt: Date;
    verifiedAt: Date;
    /** 勾選的檢查項目 id */
    items: string[];
    /** 每個欄位兩人填的值 */
    values: Record<string, {
        performer: string;
        checker: string;
    }>;
}
export interface DualVerifyPerformed {
    action: string;
    performer: Operator;
    at: Date;
    values: DualVerifyValues;
}
type __VLS_Props = {
    /** 驗證工號或識別證：回傳人員，或 null（號碼錯誤）；丟錯算驗證失敗 */
    verify: (credential: string, context: DualVerifyContext) => Operator | null | undefined | Promise<Operator | null | undefined>;
    /** 標題 */
    title?: string;
    /** 要覆核的作業（顯示文字），例如「投料：工單 WO-1001 第 3 槽」 */
    action?: string;
    /** 兩個人都要勾選的檢查項目 */
    items?: Array<string | DualVerifyItem>;
    /** 兩個人都要填、而且要一致的欄位 */
    fields?: DualVerifyField[];
    /** 覆核時看不到作業員填的值 */
    blind?: boolean;
    /** 覆核人的職稱限定（Operator.role） */
    checkerRoles?: string[];
    /** 作業員已經登入時直接帶入，不用再簽名 */
    performer?: Operator | null;
    /** 刷卡格式；不符合的掃描不理會 */
    pattern?: RegExp;
    sound?: boolean;
    disabled?: boolean;
};
type Step = 'perform' | 'check' | 'mismatch' | 'done';
/** 簽名目前這一步；成功回傳 true */
declare function submit(method?: DualVerifyContext['method']): Promise<boolean>;
/** 不一致後讓覆核人重新讀一次 */
declare function recheck(): void;
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    submit: typeof submit;
    recheck: typeof recheck;
    reset: typeof reset;
    step: import("vue").Ref<Step, Step>;
    result: import("vue").ShallowRef<DualVerifyResult | null, DualVerifyResult | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    error: (kind: DualVerifySignError, step: "performer" | "checker") => any;
    reset: () => any;
    verified: (result: DualVerifyResult) => any;
    mismatch: (fieldIds: string[], values: Record<string, {
        performer: string;
        checker: string;
    }>) => any;
    performed: (info: DualVerifyPerformed) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onError?: ((kind: DualVerifySignError, step: "performer" | "checker") => any) | undefined;
    onReset?: (() => any) | undefined;
    onVerified?: ((result: DualVerifyResult) => any) | undefined;
    onMismatch?: ((fieldIds: string[], values: Record<string, {
        performer: string;
        checker: string;
    }>) => any) | undefined;
    onPerformed?: ((info: DualVerifyPerformed) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    pattern: RegExp;
    items: Array<string | DualVerifyItem>;
    action: string;
    fields: DualVerifyField[];
    sound: boolean;
    performer: Operator | null;
    blind: boolean;
    checkerRoles: string[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
