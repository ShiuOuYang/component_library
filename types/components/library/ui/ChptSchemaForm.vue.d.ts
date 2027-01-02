import { type Component } from 'vue';
import { type FormRule, type FormRules } from '../shared/formValidation';
import type { SelectOption } from '../shared/types/ui.types';
/**
 * ChptSchemaForm（CHPT 主題） - 依設定檔產生表單
 *
 * 用一份欄位設定（陣列）產生整張表單：標籤、輸入元件、驗證規則、版面、條件顯示。
 * 適合欄位由後端或系統設定決定的情境（不同產品的檢驗項目、不同站別的報工欄位…），
 * 也適合欄位多但都很單純的維護畫面。
 *
 * 底下仍是 ChptForm + ChptFormItem，所以驗證、錯誤聚焦、無障礙行為都一樣；
 * 特殊欄位可以用 #field-{prop} 插槽自己畫，或在設定裡給 component。
 */
/** 內建的欄位種類 */
export type SchemaFieldType = 'input' | 'number' | 'textarea' | 'select' | 'radio' | 'checkbox' | 'switch' | 'date' | 'time'
/** 區段標題（不是輸入欄位，佔滿整列） */
 | 'section';
export type SchemaFieldOption = SelectOption<string | number | boolean>;
export interface SchemaFormField {
    /** 欄位路徑（對應 model，可用 a.b.c）；section 可省略 */
    prop?: string;
    label?: string;
    /** 欄位種類，預設 input */
    type?: SchemaFieldType;
    /** 自訂輸入元件（給了就不看 type）；需支援 v-model（modelValue / update:modelValue） */
    component?: Component;
    /** 傳給輸入元件的其他 props（placeholder、min、max、range…） */
    props?: Record<string, any>;
    /** select / radio / checkbox 的選項；可依目前的資料決定（例如依線別列出機台） */
    options?: SchemaFieldOption[] | ((model: Record<string, any>) => SchemaFieldOption[]);
    /** 必填 */
    required?: boolean;
    /** 這個欄位的驗證規則（與 ChptSchemaForm 的 rules 合併） */
    rules?: FormRule | FormRule[];
    /** 說明文字；section 時顯示在標題下方 */
    hint?: string;
    /** 初始值：model 裡沒有這個欄位（undefined）時填入 */
    defaultValue?: unknown;
    /** 佔幾欄（columns > 1 時）；'full' 佔滿整列 */
    span?: number | 'full';
    /** 依目前的資料決定是否顯示（隱藏的欄位不驗證） */
    visible?: (model: Record<string, any>) => boolean;
    /** 停用；可依目前的資料決定 */
    disabled?: boolean | ((model: Record<string, any>) => boolean);
}
interface ChptSchemaFormProps {
    /** 表單資料（reactive 物件）；欄位值直接寫回這個物件 */
    model: Record<string, any>;
    /** 欄位設定 */
    fields: SchemaFormField[];
    /** 額外的驗證規則（鍵是欄位路徑，與欄位自己的 rules 合併） */
    rules?: FormRules;
    /** 一列放幾個欄位（小螢幕一律一欄） */
    columns?: number;
    labelPosition?: 'top' | 'left';
    labelWidth?: string;
    gap?: 'sm' | 'md' | 'lg';
    disabled?: boolean;
    /** 欄位被隱藏時清掉它的值（還原成 defaultValue）；避免送出看不到的舊資料 */
    clearHidden?: boolean;
    /** 顯示送出 / 重設鈕 */
    showActions?: boolean;
    submitText?: string;
    resetText?: string;
}
declare var __VLS_20: string, __VLS_21: {
    field: SchemaFormField;
    model: Record<string, any>;
    value: unknown;
    setValue: (v: unknown) => void;
    disabled: boolean;
}, __VLS_30: {
    submitting: boolean;
    validate: (fields?: string | string[], options?: {
        focus?: boolean;
    }) => Promise<{
        valid: boolean;
        errors: Record<string, string>;
    }>;
    resetFields: (fields?: string | string[]) => void;
};
type __VLS_Slots = {} & {
    [K in NonNullable<typeof __VLS_20>]?: (props: typeof __VLS_21) => any;
} & {
    actions?: (props: typeof __VLS_30) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptSchemaFormProps, {
    validate: (fields?: string | string[], options?: {
        focus?: boolean;
    }) => Promise<{
        valid: boolean;
        errors: Record<string, string>;
    }>;
    validateField: (field: string) => Promise<{
        valid: boolean;
        errors: Record<string, string>;
    }>;
    resetFields: (fields?: string | string[]) => void | undefined;
    clearValidate: (fields?: string | string[]) => void | undefined;
    submit: () => Promise<void>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (prop: string, value: unknown) => any;
    invalid: (errors: Record<string, string>) => any;
    submit: (model: Record<string, any>) => any;
}, string, import("vue").PublicProps, Readonly<ChptSchemaFormProps> & Readonly<{
    onChange?: ((prop: string, value: unknown) => any) | undefined;
    onInvalid?: ((errors: Record<string, string>) => any) | undefined;
    onSubmit?: ((model: Record<string, any>) => any) | undefined;
}>, {
    disabled: boolean;
    columns: number;
    rules: FormRules;
    labelPosition: "top" | "left";
    labelWidth: string;
    gap: "sm" | "md" | "lg";
    clearHidden: boolean;
    showActions: boolean;
    submitText: string;
    resetText: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
