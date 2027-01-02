import type { DataRow, DataTableColumn, DataTableSort } from './utils/dataTable';
/**
 * 圖表外框的資料表檢視（ChptChartFrame 內部使用，沒有匯出）
 *
 * 一般的表格請用 ChptTable；這裡只做「看圖上的數字」要的：表頭固定、點標題排序
 */
type __VLS_Props = {
    /** 已經排好的資料 */
    rows: readonly DataRow[];
    columns: readonly DataTableColumn[];
    sort: DataTableSort | null;
    label: string;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    sort: (column: DataTableColumn) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSort?: ((column: DataTableColumn) => any) | undefined;
}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
