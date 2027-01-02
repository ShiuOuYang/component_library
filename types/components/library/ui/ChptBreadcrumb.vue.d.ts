/**
 * ChptBreadcrumb（CHPT 主題） - 麵包屑導覽元件
 *
 * 特性：
 * - 支援連結（有 vue-router 時是 router-link，沒有時是一般的 <a>）或點擊事件
 * - 可自訂分隔符與插槽
 * - 完整 Props / Emits 型別定義
 */
interface BreadcrumbItem {
    label: string;
    to?: string | Record<string, any>;
}
interface ChptBreadcrumbProps {
    /** 麵包屑項目 */
    items?: BreadcrumbItem[];
    /** 分隔符（Material Symbols 圖示名） */
    separator?: string;
}
declare var __VLS_8: `item-${number}`, __VLS_9: {
    item: BreadcrumbItem;
}, __VLS_18: `item-${number}`, __VLS_19: {
    item: BreadcrumbItem;
}, __VLS_22: `item-${number}`, __VLS_23: {
    item: BreadcrumbItem;
};
type __VLS_Slots = {} & {
    [K in NonNullable<typeof __VLS_8>]?: (props: typeof __VLS_9) => any;
} & {
    [K in NonNullable<typeof __VLS_18>]?: (props: typeof __VLS_19) => any;
} & {
    [K in NonNullable<typeof __VLS_22>]?: (props: typeof __VLS_23) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptBreadcrumbProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (item: BreadcrumbItem) => any;
}, string, import("vue").PublicProps, Readonly<ChptBreadcrumbProps> & Readonly<{
    onSelect?: ((item: BreadcrumbItem) => any) | undefined;
}>, {
    items: BreadcrumbItem[];
    separator: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
