import type { ComponentSize } from '../shared/types/ui.types';
interface ChptTimePickerProps {
    modelValue?: string | null;
    showSeconds?: boolean;
    minuteStep?: number;
    secondStep?: number;
    /** 可選的最早 / 最晚時間（'HH:mm' 或 'HH:mm:ss'） */
    min?: string;
    max?: string;
    label?: string;
    /** 沒有可見標籤時的無障礙名稱（例如區間裡的「開始時間」） */
    ariaLabel?: string;
    placeholder?: string;
    clearable?: boolean;
    disabled?: boolean;
    size?: ComponentSize;
    fullWidth?: boolean;
    errorText?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptTimePickerProps, {
    open: () => Promise<void>;
    close: () => void;
    focus: () => void | undefined;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: string | null) => any;
    "update:modelValue": (value: string | null) => any;
}, string, import("vue").PublicProps, Readonly<ChptTimePickerProps> & Readonly<{
    onChange?: ((value: string | null) => any) | undefined;
    "onUpdate:modelValue"?: ((value: string | null) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    min: string;
    max: string;
    size: ComponentSize;
    fullWidth: boolean;
    modelValue: string | null;
    placeholder: string;
    clearable: boolean;
    errorText: string;
    ariaLabel: string;
    showSeconds: boolean;
    minuteStep: number;
    secondStep: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
