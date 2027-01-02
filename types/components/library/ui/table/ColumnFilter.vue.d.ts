import { type ColumnFilter, type FilterSource } from './columnFilters';
type __VLS_Props = {
    column: {
        key?: string;
        title: string;
    };
    filter?: ColumnFilter;
    /** 面板要的內容；打開了才算 */
    source: (column: {
        key?: string;
        title: string;
    }) => FilterSource;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    change: (filter: ColumnFilter | undefined) => any;
    toggle: (open: boolean) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onChange?: ((filter: ColumnFilter | undefined) => any) | undefined;
    onToggle?: ((open: boolean) => any) | undefined;
}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
