import { type FormRule } from '../shared/formValidation';
/**
 * ChptFormItem（CHPT 主題） - 表單欄位
 *
 * 一個欄位 = 標籤 + 輸入元件 + 錯誤訊息（或說明文字）。放在 ChptForm 裡面，用 prop 指定欄位。
 *
 * 裡面放 ChptInput / ChptSelect / ChptTextarea / ChptInputNumber 時會自動連線：
 * 點標籤會聚焦輸入框、錯誤時輸入框變紅並帶 aria-invalid / aria-describedby。
 * 放原生的 <input> / <select> / <textarea> 也可以（只有一個時自動補上 id 與 aria 屬性）。
 * 放多個控制項（單選群組、日期區間）時，整個欄位以 role="group" 並由標籤命名。
 *
 * 驗證時機：
 *   - 離開欄位（focusout）時檢查
 *   - 值改變時只檢查 trigger: 'change' 的規則；但已經顯示錯誤時會完整重新檢查，
 *     讓使用者一改對錯誤就消失，而不是要再離開一次欄位
 */
interface ChptFormItemProps {
    /** 欄位路徑（對應 ChptForm 的 model 與 rules，可用 a.b.c） */
    prop?: string;
    /** 標籤 */
    label?: string;
    /** 必填；不設定時由規則裡有沒有 required 決定 */
    required?: boolean;
    /** 額外規則（與 ChptForm 的 rules[prop] 合併） */
    rules?: FormRule | FormRule[];
    /** 說明文字（沒有錯誤時顯示在下方） */
    hint?: string;
    /** 標籤寬度（標籤在左側時；預設跟 ChptForm） */
    labelWidth?: string;
    /** 是否顯示錯誤訊息文字 */
    showMessage?: boolean;
}
declare var __VLS_7: {}, __VLS_9: {
    error: string;
    invalid: boolean;
};
type __VLS_Slots = {} & {
    label?: (props: typeof __VLS_7) => any;
} & {
    default?: (props: typeof __VLS_9) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptFormItemProps, {
    validate: () => Promise<string>;
    clearValidate: () => void;
    resetField: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptFormItemProps> & Readonly<{}>, {
    label: string;
    required: boolean;
    rules: FormRule | FormRule[];
    labelWidth: string;
    prop: string;
    hint: string;
    showMessage: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
