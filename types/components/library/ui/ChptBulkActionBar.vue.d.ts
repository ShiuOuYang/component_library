import { type ToolbarItem } from './ChptToolbar.vue';
interface ChptBulkActionBarProps {
    /** 已勾選筆數；0 時隱藏 */
    count: number;
    /** 全部筆數；有給且 count 小於它時顯示「全選 N 筆」 */
    total?: number;
    /** 批次動作 */
    actions?: ToolbarItem[];
    /** 操作列名稱（預設取語系「批次操作」） */
    label?: string;
    /** fixed：視窗底部置中；sticky：捲動容器底部；static：一般排列 */
    strategy?: 'fixed' | 'sticky' | 'static';
    size?: 'sm' | 'md';
    /** 按 Esc 取消選取 */
    clearOnEscape?: boolean;
    /** 勾選數變動時報讀；外面已有報讀（例如表格內建摘要）時可關掉 */
    announce?: boolean;
}
declare function clear(): void;
declare var __VLS_13: {
    count: number;
    total: number | undefined;
}, __VLS_22: {};
type __VLS_Slots = {} & {
    summary?: (props: typeof __VLS_13) => any;
} & {
    default?: (props: typeof __VLS_22) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptBulkActionBarProps, {
    clear: typeof clear;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    action: (item: ToolbarItem) => any;
    clear: () => any;
    "select-all": () => any;
}, string, import("vue").PublicProps, Readonly<ChptBulkActionBarProps> & Readonly<{
    onAction?: ((item: ToolbarItem) => any) | undefined;
    onClear?: (() => any) | undefined;
    "onSelect-all"?: (() => any) | undefined;
}>, {
    label: string;
    total: number;
    size: "sm" | "md";
    actions: ToolbarItem[];
    strategy: "fixed" | "sticky" | "static";
    announce: boolean;
    clearOnEscape: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
