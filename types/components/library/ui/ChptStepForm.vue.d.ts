import type { FormRules } from '../shared/formValidation';
/**
 * ChptStepForm（CHPT 主題） - 分步表單
 *
 * 把一張長表單拆成幾步：每一步放自己的 ChptFormItem（插槽 #step-<key>），「下一步」只驗證這一步的欄位（steps[].fields），
 * 最後「送出」驗證全部；若有前面步驟的欄位不合格，自動跳回那一步並聚焦第一個錯誤。
 * - 每一步都留在 DOM（v-show），所以欄位值與錯誤狀態都保留，送出時能一次驗證
 * - 在輸入框按 Enter 是「下一步」，不會直接送出整張表
 * - 步驟列：走過的步驟可以點回去（linear=false 時任何步驟都能點）；驗證失敗的步驟標驚嘆號
 * - 換步驟時焦點移到該步的標題，螢幕閱讀器會唸「第 2 步，共 4 步：…」
 */
export interface StepFormStep {
    key: string;
    title: string;
    description?: string;
    /** 這一步要驗證的欄位（ChptFormItem 的 prop）；沒給就不驗證 */
    fields?: string[];
}
export type StepFormStatus = 'pending' | 'current' | 'done' | 'error';
export interface ChptStepFormProps {
    /** 表單資料（同 ChptForm） */
    model: Record<string, any>;
    /** 驗證規則（同 ChptForm） */
    rules?: FormRules;
    steps: StepFormStep[];
    /** 目前步驟（v-model:step，從 0 起算） */
    step?: number;
    /** 只能依序前進（走過的步驟仍可點回去）；false 時步驟列任何步驟都能點 */
    linear?: boolean;
    /** 送出中（使用端呼叫 API 時設 true，送出鈕顯示載入中） */
    submitting?: boolean;
    disabled?: boolean;
    labelPosition?: 'top' | 'left';
    labelWidth?: string;
    prevText?: string;
    nextText?: string;
    submitText?: string;
}
declare function next(): Promise<void>;
declare function prev(): void;
declare function goTo(i: number): Promise<void>;
declare function submit(): Promise<void>;
declare var __VLS_22: `step-${string}`, __VLS_23: {
    step: StepFormStep;
    index: number;
}, __VLS_25: {
    step: StepFormStep;
    index: number;
};
type __VLS_Slots = {} & {
    [K in NonNullable<typeof __VLS_22>]?: (props: typeof __VLS_23) => any;
} & {
    extra?: (props: typeof __VLS_25) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptStepFormProps, {
    next: typeof next;
    prev: typeof prev;
    /** 跳到某一步（受 linear 限制） */
    goTo: typeof goTo;
    /** 驗證全部並送出 */
    submit: typeof submit;
    /** 驗證目前（或指定）步驟 */
    validateStep: (i?: number) => Promise<boolean>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (to: number, from: number) => any;
    invalid: (errors: Record<string, string>) => any;
    submit: (model: Record<string, any>) => any;
    "update:step": (step: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptStepFormProps> & Readonly<{
    onChange?: ((to: number, from: number) => any) | undefined;
    onInvalid?: ((errors: Record<string, string>) => any) | undefined;
    onSubmit?: ((model: Record<string, any>) => any) | undefined;
    "onUpdate:step"?: ((step: number) => any) | undefined;
}>, {
    disabled: boolean;
    step: number;
    rules: FormRules;
    labelPosition: "top" | "left";
    labelWidth: string;
    submitting: boolean;
    submitText: string;
    linear: boolean;
    prevText: string;
    nextText: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
