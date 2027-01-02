import type { ComponentSize } from '../shared/types/ui.types';
/**
 * ChptNumberRange（CHPT 主題） - 數值區間輸入
 *
 * 篩選列常見的「數量 10 ~ 50」「重量 1.2 ~ 1.5 kg」：兩個 ChptInputNumber 加分隔符號，
 * v-model 是 `[最小, 最大]`，任一邊可以是 null（不設限）。
 * - 兩邊都有值且最小 > 最大時自動對調（autoSwap），不用另外寫驗證
 * - 放進 ChptFormItem：點標籤聚焦「最小值」，驗證失敗時兩格一起變紅框；整組以 role="group" 帶標籤
 * - 篩選資料時可用匯出的 `numberInRange(value, range)`（null 端視為不設限）
 */
export type NumberRangeValue = [number | null, number | null];
interface ChptNumberRangeProps {
    /** [最小, 最大]（v-model）；null 表示該端不設限 */
    modelValue?: NumberRangeValue | null;
    /** 可輸入的下限 / 上限（兩格共用） */
    min?: number;
    max?: number;
    step?: number;
    precision?: number;
    /** 單位（顯示在兩格內） */
    unit?: string;
    /** 可見標籤（不在 ChptFormItem 裡時用） */
    label?: string;
    /** 兩格的名稱（預設「最小值」「最大值」） */
    startLabel?: string;
    endLabel?: string;
    /** 預留文字（預設「最小」「最大」） */
    placeholder?: [string, string];
    /** 中間的分隔符號 */
    separator?: string;
    /** 最小 > 最大時自動對調 */
    autoSwap?: boolean;
    size?: ComponentSize;
    controls?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    fullWidth?: boolean;
    errorText?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptNumberRangeProps, {
    focus: () => void | undefined;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    blur: (event: FocusEvent) => any;
    change: (value: NumberRangeValue, oldValue: NumberRangeValue) => any;
    "update:modelValue": (value: NumberRangeValue) => any;
}, string, import("vue").PublicProps, Readonly<ChptNumberRangeProps> & Readonly<{
    onBlur?: ((event: FocusEvent) => any) | undefined;
    onChange?: ((value: NumberRangeValue, oldValue: NumberRangeValue) => any) | undefined;
    "onUpdate:modelValue"?: ((value: NumberRangeValue) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    min: number;
    max: number;
    step: number;
    unit: string;
    precision: number;
    size: ComponentSize;
    fullWidth: boolean;
    modelValue: NumberRangeValue | null;
    placeholder: [string, string];
    readonly: boolean;
    errorText: string;
    controls: boolean;
    separator: string;
    startLabel: string;
    endLabel: string;
    autoSwap: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
