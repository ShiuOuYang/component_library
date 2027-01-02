/**
 * ChptFixedTable（CHPT 主題）- 固定欄位資料表格元件
 *
 * 原 ChptTable 改名保留。主打欄位固定（keep）與欄位篩選（filter）：
 * - 支援欄位固定（keep）與取消固定
 * - 內建欄位篩選（Filter）與全文搜尋
 * - 支援分頁
 * - 每個欄位可由外部透過 slot（td-<dataIndex>）自訂內容
 * - 上百列時只畫看得到的附近，不用另外設定
 */
/** 欄位定義 */
export interface ChptFixedTableColumn {
    title: string;
    dataIndex: string;
    width: number;
    /** 一開始就固定；外面有給 v-model:fixed-columns 的照外面的 */
    defaultFixed?: boolean;
    format?: (value: unknown) => string;
    /** 固定／取消固定的圖示一直顯示。沒給時滑鼠移上去、鍵盤移到才出現；用手指時一直看得到 */
    showUnfixedIcon?: boolean;
}
export type ChptFixedTableRow = Record<string, any>;
interface ChptFixedTableProps {
    /** 是否啟用欄位固定 */
    isKeep?: boolean;
    /** 是否啟用欄位篩選 */
    isFilter?: boolean;
    /** 已套用篩選的欄位（v-model:filter-columns） */
    filterColumns?: string[];
    /** 是否固定表格（垂直捲動） */
    isFixed?: boolean;
    /** 欄位定義 */
    columns?: ChptFixedTableColumn[];
    /** 資料列 */
    data?: ChptFixedTableRow[];
    /** 捲動視口偏移（配合固定 header） */
    viewportOffset?: number | string;
    /** 外部控制的已固定欄位（v-model:fixed-columns） */
    fixedColumns?: string[];
    /** 是否顯示搜尋框 */
    showSearch?: boolean;
    /** 外部搜尋文字（v-model:search-text） */
    searchText?: string;
    /** header 字級（'2xs'…'2xl'，或完整的 text-* class） */
    headerFontSize?: string;
    /** cell 字級（同上） */
    cellFontSize?: string;
    /**
     * 分隔線顏色：主題色名（例如 'stroke-light'、'stroke-default'），會組成 divide-{color}。
     * 預設原本是 neutral-200 色階，但那個 class 從沒被產生（格線退回固定灰色，深色模式不翻轉）
     */
    divideColor?: string;
    /** 分隔線透明度（0、5、10、20、25 … 95、100） */
    divideOpacity?: string;
    /** 分隔線方向 */
    divideDirection?: 'x' | 'y' | 'xy';
    /** 分隔線粗細（'x-2'、'y-4' 這類，會組成 divide-{size}） */
    divideSize?: string;
    /** 是否啟用分頁 */
    isPagination?: boolean;
    /** 預設每頁筆數 */
    defaultPageSize?: number;
}
type __VLS_Slots = {
    /** 搜尋框那一排 */
    header?: () => unknown;
    /** 某一欄的內容 */
    [name: `td-${string}`]: ((scope: {
        column: ChptFixedTableColumn;
        row: ChptFixedTableRow;
        rowIndex: number;
    }) => unknown) | undefined;
};
declare const __VLS_base: import("vue").DefineComponent<ChptFixedTableProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:fixedColumns": (value: string[]) => any;
    "update:searchText": (value: string) => any;
    "update:filterColumns": (value: string[]) => any;
}, string, import("vue").PublicProps, Readonly<ChptFixedTableProps> & Readonly<{
    "onUpdate:fixedColumns"?: ((value: string[]) => any) | undefined;
    "onUpdate:searchText"?: ((value: string) => any) | undefined;
    "onUpdate:filterColumns"?: ((value: string[]) => any) | undefined;
}>, {
    data: ChptFixedTableRow[];
    columns: ChptFixedTableColumn[];
    isFixed: boolean;
    showSearch: boolean;
    searchText: string;
    isKeep: boolean;
    isFilter: boolean;
    filterColumns: string[];
    viewportOffset: number | string;
    fixedColumns: string[];
    headerFontSize: string;
    cellFontSize: string;
    divideColor: string;
    divideOpacity: string;
    divideDirection: "x" | "y" | "xy";
    divideSize: string;
    isPagination: boolean;
    defaultPageSize: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
