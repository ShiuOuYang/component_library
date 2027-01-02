/**
 * ChptFilterBar（CHPT 主題） - 多欄位過濾橫列
 *
 * 整合原 FilterBar：以 filters 陣列描述多個單選過濾器，
 * 並以單一物件 modelValue 雙向綁定所有欄位的值。
 *
 * 與單一過濾元件 ChptFilter（type="select"）搭配使用。
 */
interface FilterOption {
    value: string | number;
    label: string;
    count?: number;
}
interface FilterConfig {
    key: string;
    label: string;
    allLabel?: string;
    allCount?: number;
    options: FilterOption[];
}
interface ChptFilterBarProps {
    /** 過濾器配置 */
    filters?: FilterConfig[];
    /** v-model 綁定值（{ key: value }） */
    modelValue?: Record<string, string>;
    /** 是否顯示計數 */
    showCount?: boolean;
    /** 計數數值 */
    count?: number;
    /** 計數標籤 */
    countLabel?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptFilterBarProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (value: Record<string, string>) => any;
}, string, import("vue").PublicProps, Readonly<ChptFilterBarProps> & Readonly<{
    "onUpdate:modelValue"?: ((value: Record<string, string>) => any) | undefined;
}>, {
    count: number;
    modelValue: Record<string, string>;
    filters: FilterConfig[];
    showCount: boolean;
    countLabel: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
