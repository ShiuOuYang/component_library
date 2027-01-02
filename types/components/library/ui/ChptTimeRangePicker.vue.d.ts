import type { ComponentSize } from '../shared/types/ui.types';
/**
 * ChptTimeRangePicker（CHPT 主題） - 時間區間
 *
 * 班別、停機時段、可用時段這類「從幾點到幾點」。v-model 是 [開始, 結束]，
 * 每一邊是 'HH:mm'（showSeconds 時 'HH:mm:ss'）或 null。
 *
 * 兩邊各是一個完整的 ChptTimePicker（打字、面板、鍵盤操作都一樣），外層以標籤命名成一個群組。
 *
 * allowOvernight：
 *   - false（預設）：結束不能早於開始；開始的面板上限是結束、結束的下限是開始
 *   - true：夜班 22:00 – 06:00 這種跨午夜的區間；結束早於（或等於）開始時標「隔日」，
 *     時長以跨日計算
 *
 * 兩邊都有值時在右側顯示時長，並以 aria-describedby 讓螢幕閱讀器一起念出。
 */
export type TimeRange = [string | null, string | null];
interface ChptTimeRangePickerProps {
    /** v-model：[開始, 結束] */
    modelValue?: TimeRange | null;
    /** 是否允許跨午夜（夜班） */
    allowOvernight?: boolean;
    showSeconds?: boolean;
    minuteStep?: number;
    secondStep?: number;
    /** 兩邊共同的最早 / 最晚時間 */
    min?: string;
    max?: string;
    label?: string;
    startPlaceholder?: string;
    endPlaceholder?: string;
    clearable?: boolean;
    disabled?: boolean;
    size?: ComponentSize;
    fullWidth?: boolean;
    /** 是否在右側顯示時長 */
    showDuration?: boolean;
    errorText?: string;
}
declare function focus(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptTimeRangePickerProps, {
    focus: typeof focus;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: TimeRange) => any;
    "update:modelValue": (value: TimeRange) => any;
}, string, import("vue").PublicProps, Readonly<ChptTimeRangePickerProps> & Readonly<{
    onChange?: ((value: TimeRange) => any) | undefined;
    "onUpdate:modelValue"?: ((value: TimeRange) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    min: string;
    max: string;
    size: ComponentSize;
    fullWidth: boolean;
    modelValue: TimeRange | null;
    clearable: boolean;
    errorText: string;
    showSeconds: boolean;
    minuteStep: number;
    secondStep: number;
    allowOvernight: boolean;
    startPlaceholder: string;
    endPlaceholder: string;
    showDuration: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
