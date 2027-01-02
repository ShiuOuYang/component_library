import type { ComponentSize, SelectOption } from '../shared/types/ui.types';
/**
 * ChptSelect（CHPT 主題） - 下拉選單
 *
 * 兩種模式，依用到的功能自動切換：
 * - 原生模式（預設）：<select>，手機上是系統選單
 * - 自訂模式：用到 multiple / filterable / clearable / remote 任一個時，改成 WAI-ARIA combobox + listbox
 *   - 多選：選取的值顯示成標籤，超過 maxTagCount 個收合成「+N」；Backspace 刪最後一個
 *   - 搜尋：filterable 依顯示文字過濾（不分大小寫）；remote 時不在本地過濾，改發 search 事件（防抖）由使用端換 options
 *   - 分組：選項物件有 group 欄位（或 groupKey 指定的欄位）時，依出現順序分組並顯示組名
 *   - 鍵盤：↓ / ↑ 移動（略過停用的選項）、Home / End、Enter 選取、Escape 關閉、Tab 離開
 *   - 遠端搜尋換掉 options 之後，已選的值仍顯示原本的文字（元件記得看過的選項）
 *   - 大量選項：超過 100 列時只畫看得到的附近，不用設定；virtual 是每列固定高度（itemHeight）的版本
 */
export type SelectValue = string | number;
export type SelectModelValue = SelectValue | SelectValue[] | null;
export interface ChptSelectProps {
    /** v-model 值；多選時是陣列 */
    modelValue?: SelectModelValue;
    /** 選項：字串陣列或 SelectOption 物件陣列 */
    options?: Array<SelectOption | string | number>;
    /** Label */
    label?: string;
    /** 佔位符 */
    placeholder?: string;
    /** 尺寸 */
    size?: ComponentSize;
    /** 是否禁用 */
    disabled?: boolean;
    /** 是否全寬 */
    fullWidth?: boolean;
    /** 物件選項的 value key */
    valueKey?: string;
    /** 物件選項的 label key */
    labelKey?: string;
    /** 物件選項的 disabled key */
    disabledKey?: string;
    /** 物件選項的分組 key */
    groupKey?: string;
    /** 是否將值轉為數字（原生模式） */
    numberValue?: boolean;
    /** 錯誤訊息 */
    errorText?: string;
    /** 多選 */
    multiple?: boolean;
    /** 可輸入文字過濾選項 */
    filterable?: boolean;
    /** 可一鍵清除 */
    clearable?: boolean;
    /** 遠端搜尋：不在本地過濾，輸入時發 search 事件 */
    remote?: boolean;
    /** 遠端搜尋的防抖（毫秒） */
    searchDelay?: number;
    /** 載入中（遠端搜尋時由使用端控制） */
    loading?: boolean;
    /** 多選時最多顯示幾個標籤，其餘收合成 +N；0 表示全部顯示 */
    maxTagCount?: number;
    /** 多選時最多可選幾個；0 表示不限 */
    maxCount?: number;
    /** 沒有選項時的文字 */
    emptyText?: string;
    /** 搜尋沒有結果時的文字 */
    noMatchText?: string;
    /**
     * 虛擬捲動：清單只渲染看得到的列，每列固定高度（itemHeight），option 插槽的內容要放得進這個高度（自訂模式才有作用）。
     * 沒設定時，超過 100 列也只畫看得到的附近，每列高度可以不同。
     */
    virtual?: boolean;
    /** 虛擬捲動時每列的高度（px）；0 = 自動（有 description 時 48，否則 32） */
    itemHeight?: number;
}
declare var __VLS_25: {
    option: string | number | SelectOption<string | number>;
    selected: boolean;
};
type __VLS_Slots = {} & {
    option?: (props: typeof __VLS_25) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptSelectProps, {
    /** 打開選單 */
    open: () => void;
    /** 關閉選單 */
    close: () => void;
    /** 聚焦 */
    focus: () => void | undefined;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: SelectModelValue) => any;
    search: (query: string) => any;
    clear: () => any;
    "update:modelValue": (value: SelectModelValue) => any;
    "visible-change": (open: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptSelectProps> & Readonly<{
    onChange?: ((value: SelectModelValue) => any) | undefined;
    onSearch?: ((query: string) => any) | undefined;
    onClear?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((value: SelectModelValue) => any) | undefined;
    "onVisible-change"?: ((open: boolean) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    loading: boolean;
    size: ComponentSize;
    fullWidth: boolean;
    modelValue: SelectModelValue;
    placeholder: string;
    clearable: boolean;
    options: Array<SelectOption | string | number>;
    errorText: string;
    valueKey: string;
    labelKey: string;
    disabledKey: string;
    groupKey: string;
    numberValue: boolean;
    multiple: boolean;
    filterable: boolean;
    remote: boolean;
    searchDelay: number;
    maxTagCount: number;
    maxCount: number;
    emptyText: string;
    noMatchText: string;
    virtual: boolean;
    itemHeight: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
