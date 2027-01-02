import { type ToolbarItem } from './ChptToolbar.vue';
export interface PageHeaderBreadcrumb {
    label: string;
    to?: string | Record<string, any>;
}
type __VLS_Props = {
    title: string;
    subtitle?: string;
    /** 標題層級（h1 / h2 / h3） */
    level?: 1 | 2 | 3;
    breadcrumb?: PageHeaderBreadcrumb[];
    /** 返回鈕：true 回上一頁；字串或路由物件就前往該處；false 不顯示 */
    back?: boolean | string | Record<string, any>;
    backLabel?: string;
    /** 右側操作（ChptToolbar 項目） */
    actions?: ToolbarItem[];
    actionsLabel?: string;
    /** 捲動後黏在頂端並縮小 */
    sticky?: boolean;
    /** 瀏覽器分頁標題，%s 換成 title（例如 '%s｜MES'） */
    documentTitle?: string;
    /** 掛載時把焦點放到標題 */
    focusTitle?: boolean;
    /** 左右內距 */
    padded?: boolean;
};
declare var __VLS_22: {}, __VLS_24: {
    compact: boolean;
}, __VLS_26: {}, __VLS_28: {
    compact: boolean;
}, __VLS_37: {
    compact: boolean;
};
type __VLS_Slots = {} & {
    title?: (props: typeof __VLS_22) => any;
} & {
    extra?: (props: typeof __VLS_24) => any;
} & {
    subtitle?: (props: typeof __VLS_26) => any;
} & {
    actions?: (props: typeof __VLS_28) => any;
} & {
    default?: (props: typeof __VLS_37) => any;
};
declare const __VLS_base: import("vue").DefineComponent<__VLS_Props, {
    /** 把焦點放到標題（例如切換頁籤後） */
    focus: () => void | undefined;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    action: (item: ToolbarItem) => any;
    back: (event: MouseEvent) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onAction?: ((item: ToolbarItem) => any) | undefined;
    onBack?: ((event: MouseEvent) => any) | undefined;
}>, {
    back: boolean | string | Record<string, any>;
    sticky: boolean;
    level: 1 | 2 | 3;
    padded: boolean;
    actions: ToolbarItem[];
    subtitle: string;
    breadcrumb: PageHeaderBreadcrumb[];
    backLabel: string;
    actionsLabel: string;
    documentTitle: string;
    focusTitle: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
