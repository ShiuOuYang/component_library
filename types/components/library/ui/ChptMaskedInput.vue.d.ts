import { type MaskTokenDef } from '../shared/inputMask';
import type { ComponentSize } from '../shared/types/ui.types';
/**
 * ChptMaskedInput - 格式化輸入
 *
 * 序號、MAC、IP、電話、料號、日期碼這類固定格式：分隔符號自動補上、不合格式的字元擋掉，
 * 貼上時清掉多餘符號，刪除時跳過分隔符號。格式語法見 shared/inputMask.ts。
 */
export interface MaskedValue {
    /** 格式化後的值 */
    masked: string;
    /** 只有填入的字元 */
    raw: string;
    /** 必填的位置都填了（且通過 validate） */
    complete: boolean;
}
export interface ChptMaskedInputProps {
    /** v-model：預設是格式化後的值；unmask 時是只有填入字元的值 */
    modelValue?: string;
    /** 格式；給陣列時依輸入長度自動選（例如市話 / 手機） */
    mask: string | readonly string[];
    /** 自訂 / 覆寫格式字元 */
    tokens?: Record<string, MaskTokenDef>;
    /** v-model 用只有填入字元的值（例如電話只存數字） */
    unmask?: boolean;
    /** 英文字母轉大寫 */
    uppercase?: boolean;
    /** 輸入時顯示還沒填的位置（底線） */
    showMask?: boolean;
    /** 還沒填的位置用的字元 */
    placeholderChar?: string;
    /** 額外檢查（例如 IP 每段 ≤ 255）；填完但不通過時標紅、不送出 complete */
    validate?: (masked: string, raw: string) => boolean;
    /** 等寬字型（字元對齊比較好讀） */
    mono?: boolean;
    label?: string;
    /** 預設為格式樣板（例如 SN-____-____） */
    placeholder?: string;
    size?: ComponentSize;
    disabled?: boolean;
    readonly?: boolean;
    clearable?: boolean;
    fullWidth?: boolean;
    prefixIcon?: string;
    errorText?: string;
}
declare function clear(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptMaskedInputProps, {
    focus: () => void | undefined;
    clear: typeof clear;
    /** 目前格式化後的值、只有填入字元的值、是否完成 */
    value: () => MaskedValue;
    /** 給陣列格式時，目前用的是第幾個 */
    maskIndex: () => number;
    input: import("vue").Ref<HTMLInputElement | null, HTMLInputElement | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    blur: (event: FocusEvent) => any;
    focus: (event: FocusEvent) => any;
    clear: () => any;
    enter: (value: MaskedValue) => any;
    "update:modelValue": (value: string) => any;
    accept: (value: MaskedValue) => any;
    complete: (value: MaskedValue) => any;
    reject: (info: {
        char: string;
        kind?: string;
    }) => any;
}, string, import("vue").PublicProps, Readonly<ChptMaskedInputProps> & Readonly<{
    onBlur?: ((event: FocusEvent) => any) | undefined;
    onFocus?: ((event: FocusEvent) => any) | undefined;
    onClear?: (() => any) | undefined;
    onEnter?: ((value: MaskedValue) => any) | undefined;
    "onUpdate:modelValue"?: ((value: string) => any) | undefined;
    onAccept?: ((value: MaskedValue) => any) | undefined;
    onComplete?: ((value: MaskedValue) => any) | undefined;
    onReject?: ((info: {
        char: string;
        kind?: string;
    }) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    size: ComponentSize;
    fullWidth: boolean;
    modelValue: string;
    placeholder: string;
    readonly: boolean;
    clearable: boolean;
    errorText: string;
    validate: (masked: string, raw: string) => boolean;
    prefixIcon: string;
    uppercase: boolean;
    tokens: Record<string, MaskTokenDef>;
    unmask: boolean;
    showMask: boolean;
    placeholderChar: string;
    mono: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
