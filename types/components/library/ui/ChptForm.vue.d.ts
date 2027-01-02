import type { FormRules } from '../shared/formValidation';
/**
 * ChptForm（CHPT 主題） - 表單
 *
 * 搭配 ChptFormItem 使用：Form 管資料與規則，FormItem 管單一欄位的標籤、錯誤訊息與驗證時機。
 *
 * 做了哪些手刻表單常漏掉的事：
 *   - 送出時驗證全部欄位，失敗就把焦點移到「畫面上第一個」錯誤欄位並捲到可見
 *     （只顯示紅字而焦點留在送出鈕，鍵盤與螢幕閱讀器使用者不知道哪裡錯了）
 *   - 錯誤訊息以 aria-describedby 連到輸入框、輸入框帶 aria-invalid / aria-required
 *   - 離開欄位時驗證；已經顯示錯誤的欄位在修正時即時消掉錯誤
 *   - async 驗證（例如查帳號是否重複）只採用最後一次的結果
 *   - novalidate：關掉瀏覽器原生的驗證泡泡，避免同一個錯誤出現兩種樣式
 *   - Enter 送出、<button type="reset"> 還原成初始值
 */
interface ChptFormProps {
    /** 表單資料（reactive 物件）；欄位以 ChptFormItem 的 prop 指定，可用 a.b.c 路徑 */
    model: Record<string, any>;
    /** 驗證規則，鍵是欄位路徑 */
    rules?: FormRules;
    /** 標籤位置 */
    labelPosition?: 'top' | 'left';
    /** 標籤在左側時的寬度 */
    labelWidth?: string;
    /** 欄位之間的間距 */
    gap?: 'sm' | 'md' | 'lg';
    /** 停用整個表單 */
    disabled?: boolean;
}
/**
 * 驗證（不給 fields 就是全部）。
 * 回傳 { valid, errors }；失敗時把焦點移到畫面上第一個錯誤欄位。
 */
declare function validate(fields?: string | string[], options?: {
    focus?: boolean;
}): Promise<{
    valid: boolean;
    errors: Record<string, string>;
}>;
declare function resetFields(fields?: string | string[]): void;
declare function clearValidate(fields?: string | string[]): void;
declare function onSubmit(): Promise<void>;
declare var __VLS_1: {
    validate: typeof validate;
    resetFields: typeof resetFields;
    submitting: boolean;
};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptFormProps, {
    validate: typeof validate;
    validateField: (field: string) => Promise<{
        valid: boolean;
        errors: Record<string, string>;
    }>;
    resetFields: typeof resetFields;
    clearValidate: typeof clearValidate;
    /** 以程式送出（等同按下送出鈕） */
    submit: typeof onSubmit;
    el: () => HTMLFormElement | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    invalid: (errors: Record<string, string>) => any;
    submit: (model: Record<string, any>) => any;
}, string, import("vue").PublicProps, Readonly<ChptFormProps> & Readonly<{
    onInvalid?: ((errors: Record<string, string>) => any) | undefined;
    onSubmit?: ((model: Record<string, any>) => any) | undefined;
}>, {
    disabled: boolean;
    rules: FormRules;
    labelPosition: "top" | "left";
    labelWidth: string;
    gap: "sm" | "md" | "lg";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
