import { type UnitDef, type UnitPresetName } from '../shared/units';
import type { ComponentSize } from '../shared/types/ui.types';
/**
 * ChptUnitInput（CHPT 主題） - 數值＋單位
 *
 * 重量、長度、溫度、壓力這類有多種單位的數值：右邊選單位，切換時數字自動換算。
 * v-model 一律存「基準單位」的值（g、mm、°C、kPa…），畫面用哪個單位都不影響存的值，
 * 所以來回切換單位不會累積誤差。v-model:unit 是目前顯示的單位（可存到使用者偏好）。
 *
 * - units：內建組 'mass' | 'length' | 'temperature' | 'pressure' | 'volume' | 'time'，或自訂 UnitDef[]
 * - min / max 用基準單位寫，換算成顯示單位後交給輸入框限制
 * - showBase：顯示單位不是基準單位時，下方顯示基準單位的值（「= 1500 g」）
 * - 沒有指定 precision 時顯示最多 4 位小數（只影響顯示；沒有改數字時不會改到存的值）
 * - 放進 ChptFormItem：數字輸入框沿用 FormItem 的標籤與錯誤狀態；單位選單有自己的名稱
 */
interface ChptUnitInputProps {
    /** 基準單位的值（v-model）；空白是 null */
    modelValue?: number | null;
    /** 目前顯示的單位（v-model:unit）；不給時用 defaultUnit 或第一個 */
    unit?: string;
    /** 非受控時一開始的顯示單位 */
    defaultUnit?: string;
    /** 單位組 */
    units?: readonly UnitDef[] | UnitPresetName;
    /** 基準單位的上下限 */
    min?: number;
    max?: number;
    /** 顯示單位的增減量 */
    step?: number;
    /** 顯示單位的小數位數（UnitDef.precision 優先） */
    precision?: number;
    /** 顯示基準單位的換算結果 */
    showBase?: boolean;
    label?: string;
    placeholder?: string;
    size?: ComponentSize;
    controls?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    fullWidth?: boolean;
    errorText?: string;
}
declare function focus(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptUnitInputProps, {
    focus: typeof focus;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    blur: (event: FocusEvent) => any;
    change: (value: number | null, oldValue: number | null) => any;
    "update:modelValue": (value: number | null) => any;
    "update:unit": (unit: string) => any;
}, string, import("vue").PublicProps, Readonly<ChptUnitInputProps> & Readonly<{
    onBlur?: ((event: FocusEvent) => any) | undefined;
    onChange?: ((value: number | null, oldValue: number | null) => any) | undefined;
    "onUpdate:modelValue"?: ((value: number | null) => any) | undefined;
    "onUpdate:unit"?: ((unit: string) => any) | undefined;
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
    modelValue: number | null;
    placeholder: string;
    readonly: boolean;
    errorText: string;
    controls: boolean;
    units: readonly UnitDef[] | UnitPresetName;
    defaultUnit: string;
    showBase: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
