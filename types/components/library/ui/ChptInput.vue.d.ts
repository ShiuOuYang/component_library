import type { ComponentSize, InputNativeType } from '../shared/types/ui.types';
/**
 * ChptInput（CHPT 主題） - 通用輸入框元件
 *
 * 特性：
 * - v-model 支援（modelValue）
 * - 完整 Props / Emits 型別定義
 * - 前綴圖示、可清除、錯誤訊息
 * - 一致性寫法（interface + withDefaults + typed emits）
 * - showPassword：type="password" 時顯示「顯示 / 隱藏密碼」切換鈕（aria-pressed）
 * - showCount：右側顯示字數（有 maxlength 時「n / max」），並以 aria-describedby 讓報讀器讀到
 * - #prefix / #suffix 插槽、suffixIcon；左右留白依實際寬度計算，內容多寬都不會壓到文字
 * - code：批號、工號、條碼這類代碼，手機鍵盤打什麼就是什麼（不自動改大寫、不換字）
 * - inputAttrs：直接加在 <input> 上的原生屬性（name、autocomplete、inputmode…）。
 *   一般的 attrs 仍放在外框上（維持原本行為）
 */
interface ChptInputProps {
    /** v-model 值 */
    modelValue?: string | number;
    /** 原生 input type */
    type?: InputNativeType;
    /** Label */
    label?: string;
    /** 佔位符 */
    placeholder?: string;
    /** 尺寸 */
    size?: ComponentSize;
    /** 是否禁用 */
    disabled?: boolean;
    /** 是否唯讀 */
    readonly?: boolean;
    /** 可否清除 */
    clearable?: boolean;
    /** 是否全寬 */
    fullWidth?: boolean;
    /** 前方圖示（Material Symbols） */
    prefixIcon?: string;
    /** 最大長度 */
    maxlength?: number | string;
    /** 錯誤訊息 */
    errorText?: string;
    /** type="password" 時顯示「顯示 / 隱藏密碼」鈕 */
    showPassword?: boolean;
    /** 顯示字數 */
    showCount?: boolean;
    /** 後方圖示（Material Symbols）；有 #suffix 時以插槽為準 */
    suffixIcon?: string;
    /** 編號、代碼（批號、工號、條碼、單號）：手機鍵盤打什麼就是什麼，不改大寫、不換字、不記住打過的。type="search" 一律如此 */
    code?: boolean;
    /** 加在 <input> 上的原生屬性，例如 { name: 'password', autocomplete: 'current-password' } */
    inputAttrs?: Record<string, any>;
}
declare var __VLS_1: {}, __VLS_21: {};
type __VLS_Slots = {} & {
    prefix?: (props: typeof __VLS_1) => any;
} & {
    suffix?: (props: typeof __VLS_21) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptInputProps, {
    /** 原生 input */
    input: import("vue").Ref<HTMLInputElement | null, HTMLInputElement | null>;
    focus: () => void | undefined;
    blur: () => void | undefined;
    select: () => void | undefined;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    blur: (event: FocusEvent) => any;
    focus: (event: FocusEvent) => any;
    clear: () => any;
    "update:modelValue": (value: string) => any;
}, string, import("vue").PublicProps, Readonly<ChptInputProps> & Readonly<{
    onBlur?: ((event: FocusEvent) => any) | undefined;
    onFocus?: ((event: FocusEvent) => any) | undefined;
    onClear?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((value: string) => any) | undefined;
}>, {
    disabled: boolean;
    code: boolean;
    label: string;
    size: ComponentSize;
    type: InputNativeType;
    fullWidth: boolean;
    modelValue: string | number;
    placeholder: string;
    readonly: boolean;
    clearable: boolean;
    errorText: string;
    prefixIcon: string;
    maxlength: number | string;
    showPassword: boolean;
    showCount: boolean;
    suffixIcon: string;
    inputAttrs: Record<string, any>;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
