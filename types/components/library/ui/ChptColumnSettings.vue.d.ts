import { type ColumnSettingsColumn, type ColumnSettingsState } from '../shared/columnSettings';
type __VLS_Props = {
    /** 可以設定的欄位（key、顯示名稱、預設值） */
    columns: ColumnSettingsColumn[];
    /** 設定（v-model） */
    modelValue?: ColumnSettingsState | null;
    /** 記在瀏覽器的鍵；同一個系統裡每張表格給不同的值 */
    persistKey?: string;
    /** 可以調整順序 */
    reorderable?: boolean;
    /** 可以固定在左 / 右側 */
    pinnable?: boolean;
    /** 至少顯示幾欄 */
    minVisible?: number;
    /** 直接顯示設定面板（放在側欄、設定頁），不用按鈕彈出 */
    inline?: boolean;
    /** 按鈕文字，預設「欄位」 */
    label?: string;
    placement?: 'top' | 'top-start' | 'top-end' | 'bottom' | 'bottom-start' | 'bottom-end' | 'left' | 'right';
    size?: 'sm' | 'md';
};
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    reset: typeof reset;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (state: ColumnSettingsState) => any;
    reset: () => any;
    "update:modelValue": (state: ColumnSettingsState) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onChange?: ((state: ColumnSettingsState) => any) | undefined;
    onReset?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((state: ColumnSettingsState) => any) | undefined;
}>, {
    label: string;
    size: "sm" | "md";
    modelValue: ColumnSettingsState | null;
    inline: boolean;
    placement: "top" | "top-start" | "top-end" | "bottom" | "bottom-start" | "bottom-end" | "left" | "right";
    persistKey: string;
    reorderable: boolean;
    pinnable: boolean;
    minVisible: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
