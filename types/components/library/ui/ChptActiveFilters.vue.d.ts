import type { ComponentSize } from '../shared/types/ui.types';
export interface ActiveFilterItem {
    /** 唯一識別（同一欄位多個值時用 'line:SMT-1' 之類） */
    key: string;
    /** 欄位名稱（產線）；可省略 */
    label?: string;
    /** 顯示的值（SMT-1） */
    value: string;
    /** 可以移除（預設 true） */
    removable?: boolean;
}
type __VLS_Props = {
    items?: ActiveFilterItem[];
    /** 最多顯示幾個，其餘收起；0 = 全部顯示 */
    max?: number;
    /** 可移除的條件有幾個以上才顯示「清除全部」；0 = 不顯示 */
    clearMin?: number;
    /** 前面顯示「篩選：」 */
    showLabel?: boolean;
    label?: string;
    clearText?: string;
    /** 全部清掉後焦點移到哪裡（CSS 選擇器、元素，或回傳元素的函式） */
    returnFocus?: string | HTMLElement | (() => HTMLElement | null | undefined);
    size?: ComponentSize;
};
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    extra?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<__VLS_Props, {
    /** 把焦點放到第一個可移除的條件 */
    focus: () => void | undefined;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    clear: (removed: ActiveFilterItem[]) => any;
    remove: (item: ActiveFilterItem) => any;
    "update:items": (items: ActiveFilterItem[]) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onClear?: ((removed: ActiveFilterItem[]) => any) | undefined;
    onRemove?: ((item: ActiveFilterItem) => any) | undefined;
    "onUpdate:items"?: ((items: ActiveFilterItem[]) => any) | undefined;
}>, {
    label: string;
    items: ActiveFilterItem[];
    max: number;
    size: ComponentSize;
    showLabel: boolean;
    clearMin: number;
    clearText: string;
    returnFocus: string | HTMLElement | (() => HTMLElement | null | undefined);
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
