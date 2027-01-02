import type { ComponentSize } from '../shared/types/ui.types';
import { type DatePreset, type ShiftDef } from '../shared/datePresets';
/**
 * ChptDatePicker（CHPT 主題） - 日期選擇元件
 *
 * 基於 @vuepic/vue-datepicker 封裝，
 * 支援單日、日期區間、時間選擇。
 *
 * 特性：
 * - v-model 支援
 * - 完整 Props 型別定義
 * - 尺寸樣式統一
 */
export type ChptDatePickerValue = string | Date | [Date | string, Date | string] | null;
interface ChptDatePickerProps {
    /** v-model 值 */
    modelValue?: ChptDatePickerValue | null;
    /** Label */
    label?: string;
    /** 佔位符 */
    placeholder?: string;
    /** 是否為日期區間 */
    range?: boolean;
    /** 是否啟用時間選擇 */
    enableTimePicker?: boolean;
    /** 顯示格式 */
    format?: string;
    /** 最小日期 */
    minDate?: string | Date;
    /** 最大日期 */
    maxDate?: string | Date;
    /** 尺寸 */
    size?: ComponentSize;
    /** 是否禁用 */
    disabled?: boolean;
    /** 可否清除 */
    clearable?: boolean;
    /** 是否自動套用 */
    autoApply?: boolean;
    /** 是否全寬 */
    fullWidth?: boolean;
    /** 錯誤訊息 */
    errorText?: string;
    /**
     * 快捷選項（日曆旁的按鈕）：true 為預設的今天、昨天、本週、近 7 天、本月、上月；
     * 也可以指定內建的 key（含 'currentShift' / 'previousShift'）或自訂 { label, value }。
     * 單日模式時取區間的開始日
     */
    presets?: boolean | DatePreset[];
    /** 一週的第一天（0 = 週日、1 = 週一）；影響日曆與「本週 / 上週」 */
    weekStart?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
    /** 班別（'currentShift' / 'previousShift' 用）；不給時為早班 08:00、晚班 20:00 */
    shifts?: ShiftDef[];
}
declare const __VLS_export: import("vue").DefineComponent<ChptDatePickerProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    clear: () => any;
    "update:modelValue": (value: ChptDatePickerValue) => any;
}, string, import("vue").PublicProps, Readonly<ChptDatePickerProps> & Readonly<{
    onClear?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((value: ChptDatePickerValue) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    size: ComponentSize;
    fullWidth: boolean;
    range: boolean;
    modelValue: ChptDatePickerValue | null;
    enableTimePicker: boolean;
    placeholder: string;
    minDate: string | Date;
    maxDate: string | Date;
    weekStart: 0 | 1 | 2 | 3 | 4 | 5 | 6;
    format: string;
    clearable: boolean;
    autoApply: boolean;
    errorText: string;
    presets: boolean | DatePreset[];
    shifts: ShiftDef[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
