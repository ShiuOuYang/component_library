import { type DurationUnit } from '../shared/duration';
import type { ComponentSize } from '../shared/types/ui.types';
/**
 * ChptDurationInput（CHPT 主題） - 時長輸入
 *
 * 停機時間、標準工時、保養週期、逾時設定…一格文字輸入就好，不用拆成「時」「分」兩個數字框：
 * 打 `1h30m`、`1:30`、`90`（純數字依 numberUnit，預設分鐘）、`1.5h`，或語系的寫法（中文「1 小時 30 分」）都可以，
 * 離開欄位或按 Enter 時換成統一的顯示（「1 小時 30 分鐘」或時鐘格式 `1:30`）。
 *
 * - v-model 是數字，單位由 unit 決定（預設秒；也可以 'ms' / 'min' / 'h'），空白是 null
 * - 輸入時下方預覽會變成多少；看不懂時顯示說明、不改值
 * - ↑ / ↓ 加減 step（預設一個最小單位），PageUp / PageDown 加減大一級的單位；Esc 還原成目前的值
 * - min / max 超出時夾到範圍內（預覽會先說）
 * - presets：常用時長的快選按鈕
 */
export type DurationModelUnit = 'ms' | 's' | 'min' | 'h';
interface ChptDurationInputProps {
    /** 時長（v-model），單位見 unit；null 是空白 */
    modelValue?: number | null;
    /** v-model / min / max / step / presets 的單位 */
    unit?: DurationModelUnit;
    /** 純數字輸入的單位（「90」是 90 分鐘還是 90 秒），預設同 smallestUnit */
    numberUnit?: DurationUnit;
    /** 顯示到的最大單位，預設 'h'（26 小時顯示「26 小時」，'d' 時顯示「1 天 2 小時」） */
    largestUnit?: DurationUnit;
    /** 顯示與取整的最小單位，預設 'min' */
    smallestUnit?: DurationUnit;
    /** 'units'：1 小時 30 分鐘；'clock'：1:30 */
    display?: 'units' | 'clock';
    /** 下限 / 上限（unit 單位） */
    min?: number;
    max?: number;
    /** 方向鍵每次加減（unit 單位）；預設一個 smallestUnit */
    step?: number;
    /** 快選按鈕（unit 單位） */
    presets?: readonly number[];
    label?: string;
    placeholder?: string;
    size?: ComponentSize;
    disabled?: boolean;
    readonly?: boolean;
    clearable?: boolean;
    fullWidth?: boolean;
    prefixIcon?: string;
    errorText?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptDurationInputProps, {
    focus: () => void | undefined;
    select: () => void | undefined;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    blur: (event: FocusEvent) => any;
    change: (value: number | null, oldValue: number | null) => any;
    "update:modelValue": (value: number | null) => any;
}, string, import("vue").PublicProps, Readonly<ChptDurationInputProps> & Readonly<{
    onBlur?: ((event: FocusEvent) => any) | undefined;
    onChange?: ((value: number | null, oldValue: number | null) => any) | undefined;
    "onUpdate:modelValue"?: ((value: number | null) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    min: number;
    max: number;
    step: number;
    unit: DurationModelUnit;
    size: ComponentSize;
    fullWidth: boolean;
    modelValue: number | null;
    placeholder: string;
    readonly: boolean;
    clearable: boolean;
    errorText: string;
    presets: readonly number[];
    prefixIcon: string;
    display: "units" | "clock";
    numberUnit: DurationUnit;
    largestUnit: DurationUnit;
    smallestUnit: DurationUnit;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
