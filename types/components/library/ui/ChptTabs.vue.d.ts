/**
 * ChptTabs（CHPT 主題） - 選項卡元件
 *
 * 特性：
 * - tabs 陣列定義頁籤，可搭配 icon / badge
 * - v-model 控制目前 index
 * - 支援 panel-N 插槽自訂每個面板內容
 * - 照 WAI-ARIA tabs：tab ↔ tabpanel 以 aria-controls / aria-labelledby 關聯；
 *   ← → 切換（略過停用、頭尾循環）、Home / End，只有目前的頁籤在 Tab 順序裡（roving tabindex）
 * - closable（全部或單一頁籤）顯示關閉鈕，也可以在頁籤上按 Delete；add 鈕發 add 事件。
 *   元件不自己增刪 tabs，由使用端改陣列（關掉目前這頁時，使用端決定要切到哪一頁）
 * - 分頁太多時水平捲動，目前的頁籤自動捲到看得見
 * - keepAlive：看過的分頁保留在 DOM（表單輸入、捲動位置不會因切換而消失）
 */
export interface ChptTabItem {
    label: string;
    icon?: string;
    content?: string;
    badge?: number;
    disabled?: boolean;
    /** 可關閉（覆蓋元件的 closable） */
    closable?: boolean;
    /** 穩定的識別值；分頁會增刪時請給，避免面板狀態錯位 */
    key?: string | number;
}
export interface ChptTabsProps {
    /** 頁籤定義 */
    tabs?: ChptTabItem[];
    /** 目前 index（v-model） */
    modelValue?: number;
    /** 是否水平置中 */
    centered?: boolean;
    /**
     * 動態判斷某個頁籤是否停用。
     * 與 ChptTabItem.disabled 同時存在時，任一為 true 即停用。
     */
    disabledTab?: (tab: ChptTabItem) => boolean;
    /** 頁籤可關閉 */
    closable?: boolean;
    /** 顯示新增鈕 */
    addable?: boolean;
    /** 看過的分頁保留在 DOM */
    keepAlive?: boolean;
    /** tablist 的無障礙名稱 */
    ariaLabel?: string;
}
declare var __VLS_25: `panel-${number}`, __VLS_26: {
    tab: ChptTabItem;
    index: number;
}, __VLS_28: {
    tab: ChptTabItem;
    index: number;
};
type __VLS_Slots = {} & {
    [K in NonNullable<typeof __VLS_25>]?: (props: typeof __VLS_26) => any;
} & {
    panel?: (props: typeof __VLS_28) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptTabsProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (index: number) => any;
    close: (index: number, tab: ChptTabItem) => any;
    add: () => any;
    "update:modelValue": (value: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptTabsProps> & Readonly<{
    onChange?: ((index: number) => any) | undefined;
    onClose?: ((index: number, tab: ChptTabItem) => any) | undefined;
    onAdd?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((value: number) => any) | undefined;
}>, {
    tabs: ChptTabItem[];
    modelValue: number;
    ariaLabel: string;
    closable: boolean;
    keepAlive: boolean;
    centered: boolean;
    disabledTab: (tab: ChptTabItem) => boolean;
    addable: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
