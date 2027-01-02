import type { ComponentSize } from '../shared/types/ui.types';
/**
 * ChptInputTag —— 輸入多個值成為標籤（序號、Email、關鍵字）
 *
 * - Enter 或分隔字元（預設逗號、分號、換行）加入；失焦時把打到一半的也加入（addOnBlur）
 * - 貼上「A001, A002; A003」一次拆成多個
 * - 輸入框空白時 Backspace：第一次標記最後一個、第二次才刪（避免連按刪過頭）
 * - 重複值、超過 max、validate 不通過時不加入，並以 aria-live 說明原因
 */
interface ChptInputTagProps {
    modelValue?: string[];
    label?: string;
    placeholder?: string;
    /** 最多幾個 */
    max?: number;
    /** 分隔字元：輸入或貼上時遇到就切開 */
    separators?: string[];
    /** 允許重複 */
    allowDuplicates?: boolean;
    /** 自訂檢查：回傳錯誤訊息字串表示拒絕 */
    validate?: (value: string) => string | true | undefined;
    /** 失焦時把打到一半的文字也加入 */
    addOnBlur?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    size?: ComponentSize;
    fullWidth?: boolean;
    errorText?: string;
}
declare function focusInput(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptInputTagProps, {
    focus: typeof focusInput;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    add: (value: string) => any;
    "update:modelValue": (value: string[]) => any;
    remove: (value: string) => any;
    reject: (value: string, reason: string) => any;
}, string, import("vue").PublicProps, Readonly<ChptInputTagProps> & Readonly<{
    onAdd?: ((value: string) => any) | undefined;
    "onUpdate:modelValue"?: ((value: string[]) => any) | undefined;
    onRemove?: ((value: string) => any) | undefined;
    onReject?: ((value: string, reason: string) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    max: number;
    size: ComponentSize;
    fullWidth: boolean;
    modelValue: string[];
    placeholder: string;
    readonly: boolean;
    errorText: string;
    validate: (value: string) => string | true | undefined;
    separators: string[];
    allowDuplicates: boolean;
    addOnBlur: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
