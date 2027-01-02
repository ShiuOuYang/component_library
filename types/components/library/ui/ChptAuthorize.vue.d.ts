import type { Operator } from '../shared/useOperator';
/**
 * ChptAuthorize（CHPT 主題） - 主管授權（第二人確認）
 *
 * 放行 NG 品、跳過防錯、修改已鎖定的參數、作廢單據 —— 作業員自己不能決定，要主管刷卡或輸入授權碼。
 * - `v-model` 開關；或用 ref 的 `request({ action })` 取得 Promise（授權成功得到結果，取消得到 null）
 * - `reasons` 原因選項（大按鈕），`note` 補充說明；`require-reason` / `require-note` 必填
 * - 主管可以直接刷識別證（不必點輸入框），也可以輸入授權碼；`verify(credential, context)` 由父層驗證，
 *   回傳授權人（Operator）或 null（號碼錯誤 / 沒有權限）
 * - `requester`：發起人的工號，不能授權自己發起的操作
 * - 連續失敗 `max-attempts` 次鎖定 `lockout` 毫秒
 * - 授權結果帶時間、原因、說明、授權人與方式（刷卡 / 輸入），可直接寫進稽核紀錄
 */
export interface AuthorizeReason {
    value: string;
    label: string;
}
export interface AuthorizeContext {
    /** 要授權的操作（顯示文字） */
    action: string;
    reason: string | null;
    note: string;
    /** scan 刷卡、manual 輸入後按授權 */
    method: 'scan' | 'manual';
}
export interface AuthorizeResult extends AuthorizeContext {
    approver: Operator;
    /** 授權時間 */
    at: Date;
}
export type AuthorizeError = 'denied' | 'self' | 'failed' | 'locked';
export interface AuthorizeRequest {
    /** 要授權的操作，例如「放行 NG 品 SN 1001」 */
    action?: string;
    /** 標題（預設「需要主管授權」） */
    title?: string;
}
interface ChptAuthorizeProps {
    /** 開關 */
    modelValue?: boolean;
    /** 驗證：回傳授權人，或 null（號碼錯誤 / 沒有權限）；丟錯算驗證失敗 */
    verify: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>;
    /** 要授權的操作（request() 可以每次給不同的） */
    action?: string;
    /** 標題 */
    title?: string;
    /** 原因選項 */
    reasons?: Array<string | AuthorizeReason>;
    /** 有原因選項時必須選 */
    requireReason?: boolean;
    /** 顯示補充說明 */
    note?: boolean;
    /** 補充說明必填 */
    requireNote?: boolean;
    /** 發起人工號：不能授權自己發起的操作 */
    requester?: string;
    /** 刷卡的格式；不符合的掃描不理會 */
    pattern?: RegExp;
    /** 刷卡後直接送出（原因、說明已填好時） */
    submitOnScan?: boolean;
    /** 連續失敗幾次鎖定；0 不鎖 */
    maxAttempts?: number;
    /** 鎖定多久（毫秒） */
    lockout?: number;
    /** 成功、失敗的提示音 */
    sound?: boolean;
}
type __VLS_Slots = {
    /** 標題下方的補充內容（NG 明細、目前的參數值） */
    default?(): unknown;
};
declare function cancel(): void;
/** 開啟授權視窗；授權成功得到結果，取消得到 null */
declare function request(info?: AuthorizeRequest): Promise<AuthorizeResult | null>;
declare const __VLS_base: import("vue").DefineComponent<ChptAuthorizeProps, {
    request: typeof request;
    cancel: typeof cancel;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    cancel: () => any;
    error: (reason: AuthorizeError) => any;
    "update:modelValue": (open: boolean) => any;
    authorized: (result: AuthorizeResult) => any;
}, string, import("vue").PublicProps, Readonly<ChptAuthorizeProps> & Readonly<{
    onCancel?: (() => any) | undefined;
    onError?: ((reason: AuthorizeError) => any) | undefined;
    "onUpdate:modelValue"?: ((open: boolean) => any) | undefined;
    onAuthorized?: ((result: AuthorizeResult) => any) | undefined;
}>, {
    title: string;
    pattern: RegExp;
    action: string;
    lockout: number;
    modelValue: boolean;
    note: boolean;
    sound: boolean;
    reasons: Array<string | AuthorizeReason>;
    requireReason: boolean;
    requireNote: boolean;
    requester: string;
    submitOnScan: boolean;
    maxAttempts: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
