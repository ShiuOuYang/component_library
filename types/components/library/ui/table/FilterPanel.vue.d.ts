import { type ColumnFilter, type FilterSource } from './columnFilters';
type __VLS_Props = {
    source: FilterSource;
    filter?: ColumnFilter;
    /** 打開後直接停在第一個輸入框；用手指打開的不要，螢幕鍵盤會跳出來 */
    autofocus?: boolean;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    change: (filter: ColumnFilter | undefined) => any;
    close: () => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onChange?: ((filter: ColumnFilter | undefined) => any) | undefined;
    onClose?: (() => any) | undefined;
}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
