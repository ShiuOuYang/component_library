import type { ComponentSize } from '../shared/types/ui.types';
/**
 * ChptTextarea（CHPT 主題） - 通用文字區域元件
 *
 * 特性：
 * - v-model 支援（modelValue）
 * - 完整 Props / Emits 型別定義
 * - 字數統計、自動高度、錯誤訊息
 * - 一致性寫法（interface + withDefaults + typed emits）
 */
interface ChptTextareaProps {
    /** v-model 值 */
    modelValue?: string;
    /** Label */
    label?: string;
    /** 佔位符 */
    placeholder?: string;
    /** 尺寸 */
    size?: ComponentSize;
    /** 行數 */
    rows?: number;
    /** 是否禁用 */
    disabled?: boolean;
    /** 是否唯讀 */
    readonly?: boolean;
    /** 是否全寬 */
    fullWidth?: boolean;
    /** 最大長度 */
    maxlength?: number | string;
    /** 顯示字數統計 */
    showCount?: boolean;
    /** 自動高度 */
    autosize?: boolean;
    /** 錯誤訊息 */
    errorText?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptTextareaProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    blur: (event: FocusEvent) => any;
    focus: (event: FocusEvent) => any;
    "update:modelValue": (value: string) => any;
}, string, import("vue").PublicProps, Readonly<ChptTextareaProps> & Readonly<{
    onBlur?: ((event: FocusEvent) => any) | undefined;
    onFocus?: ((event: FocusEvent) => any) | undefined;
    "onUpdate:modelValue"?: ((value: string) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    rows: number;
    size: ComponentSize;
    fullWidth: boolean;
    modelValue: string;
    placeholder: string;
    readonly: boolean;
    errorText: string;
    maxlength: number | string;
    showCount: boolean;
    autosize: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
