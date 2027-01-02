/**
 * ChptVerdict（CHPT 主題） - 判定大字
 *
 * 檢驗站、測試治具、出貨檢查的「這一件過不過」。整塊綠底 OK / 紅底 NG，遠遠就看得到；
 * 下面一行是原因（「外徑 10.14 超出上限 10.10」）。
 * - `v-model` 為判定：'ok' | 'ng' | 'warn' | 'pending'（判定中）| null（待測）
 * - 判定改變時報讀（NG 用 assertive）；`sound` 播放提示音（OK 一聲、NG 兩聲）；`flash` NG 出現時閃三下（減少動態效果時不閃）
 * - `autoReset`（毫秒）：OK / 注意 顯示這麼久後回到待測，換下一件；NG 預設不自動清除，要 `acknowledge` 按「確認」或由父層改值
 * - `text` 自訂大字（例如「PASS」）；`label` 上方的小字（序號、工站）
 */
export type VerdictValue = 'ok' | 'ng' | 'warn' | 'pending' | null;
interface ChptVerdictProps {
    /** 判定 */
    modelValue?: VerdictValue;
    /** 自訂大字（不給時依判定顯示 OK / NG…） */
    text?: string;
    /** 判定原因或量測值 */
    reason?: string;
    /** 上方小字（序號、工站、品名） */
    label?: string;
    size?: 'sm' | 'md' | 'lg';
    /** solid 整塊實心色；subtle 淡色底 */
    variant?: 'solid' | 'subtle';
    /** 顯示圖示 */
    icon?: boolean;
    /** 判定改變時報讀 */
    announce?: boolean;
    /** 判定改變時播放提示音 */
    sound?: boolean;
    /** NG 出現時閃爍 */
    flash?: boolean;
    /** OK / 注意 顯示多久後回到待測（毫秒，0 不自動） */
    autoReset?: number;
    /** NG 也自動回到待測 */
    autoResetNg?: boolean;
    /** NG 時顯示「確認」按鈕 */
    acknowledge?: boolean;
}
declare function reset(): void;
declare var __VLS_7: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_7) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptVerdictProps, {
    reset: typeof reset;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: VerdictValue) => any;
    reset: () => any;
    "update:modelValue": (value: VerdictValue) => any;
    acknowledge: () => any;
}, string, import("vue").PublicProps, Readonly<ChptVerdictProps> & Readonly<{
    onChange?: ((value: VerdictValue) => any) | undefined;
    onReset?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((value: VerdictValue) => any) | undefined;
    onAcknowledge?: (() => any) | undefined;
}>, {
    text: string;
    label: string;
    size: "sm" | "md" | "lg";
    icon: boolean;
    modelValue: VerdictValue;
    flash: boolean;
    variant: "solid" | "subtle";
    announce: boolean;
    sound: boolean;
    reason: string;
    autoReset: number;
    autoResetNg: boolean;
    acknowledge: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
