import { type PeriodRange, type PeriodUnit } from '../shared/period';
/**
 * ChptPeriodPicker（CHPT 主題） - 期間切換
 *
 * 報表、看板頁頂的「日 / 週 / 月 / 季 / 年」切換加上「‹ 2026 年第 49 週 ›」與「本週」：
 * - v-model 是期間的開始日期；v-model:unit 是單位；change 送出完整期間 { start, end, nextStart, unit }
 * - 換單位時：正在看的期間包含今天 → 跳到今天所在的新期間；否則以目前期間的開始日為準
 * - min / max 限制可切換的範圍（超出時上一期 / 下一期停用）
 * - 期間文字變動時禮貌報讀；上一期 / 下一期按鈕的名稱會跟著單位變（「上一週」「上個月」）
 *
 * ```vue
 * <ChptPeriodPicker v-model="start" v-model:unit="unit" @change="({ start, end }) => load(start, end)" />
 * ```
 */
interface ChptPeriodPickerProps {
    /** 期間內任一天（v-model；送出的是期間開始日）；不給用今天 */
    modelValue?: Date | string | number | null;
    /** 單位（v-model:unit） */
    unit?: PeriodUnit;
    /** 可選的單位；只有一個時不顯示切換 */
    units?: PeriodUnit[];
    /** 一週從星期幾開始（0 = 週日，1 = 週一）；週一時週次用 ISO 8601 */
    weekStartsOn?: number;
    /** 可切換的最早 / 最晚日期 */
    min?: Date | string | number;
    max?: Date | string | number;
    /** 顯示「本週 / 本月」按鈕 */
    showCurrent?: boolean;
    /** 自訂期間文字 */
    format?: (range: PeriodRange) => string | {
        main: string;
        sub?: string;
    };
    /** 群組名稱（預設「期間」） */
    label?: string;
    size?: 'sm' | 'md';
    disabled?: boolean;
    /** 「今天」（測試、示範用） */
    today?: Date;
}
declare function goCurrent(): void;
declare var __VLS_28: {
    range: PeriodRange;
    unit: PeriodUnit;
};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_28) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptPeriodPickerProps, {
    range: import("vue").ComputedRef<PeriodRange>;
    prev: () => void;
    next: () => void;
    goCurrent: typeof goCurrent;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (range: PeriodRange) => any;
    "update:modelValue": (start: Date) => any;
    "update:unit": (unit: PeriodUnit) => any;
}, string, import("vue").PublicProps, Readonly<ChptPeriodPickerProps> & Readonly<{
    onChange?: ((range: PeriodRange) => any) | undefined;
    "onUpdate:modelValue"?: ((start: Date) => any) | undefined;
    "onUpdate:unit"?: ((unit: PeriodUnit) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    min: Date | string | number;
    max: Date | string | number;
    unit: PeriodUnit;
    size: "sm" | "md";
    modelValue: Date | string | number | null;
    today: Date;
    format: (range: PeriodRange) => string | {
        main: string;
        sub?: string;
    };
    weekStartsOn: number;
    units: PeriodUnit[];
    showCurrent: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
