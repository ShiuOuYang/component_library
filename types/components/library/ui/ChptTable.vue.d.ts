import { type ColumnFilters, type FilterKind } from './table/columnFilters';
import type { SelectOption } from '../shared/types/ui.types';
/**
 * ChptTable - 資料表格：排序、篩選、分頁、勾選、展開列、樹狀、合計、欄位設定、編輯儲存格、虛擬捲動、伺服器端模式
 */
export type DataRow = Record<string, any>;
export interface Column {
    key?: string;
    title: string;
    sortable?: boolean;
    sortType?: 'string' | 'number' | 'date';
    style?: string | Record<string, string>;
    /** 初始欄寬（px）；resizable 時為拖曳起點 */
    width?: number;
    /** 拖曳時的最小欄寬（px，預設 48，有篩選鈕的 72） */
    minWidth?: number;
    /** resizable 開啟時，個別欄位可設 false 不給拖 */
    resizable?: boolean;
    /** 表頭與儲存格的對齊（預設置中）；同 Vuetify 用 start / end，也接受 left / right。數字欄通常靠右（end） */
    align?: ColumnAlign;
    /**
     * 子欄位：有 children 的是群組欄（多層表頭，同 Vuetify 的 headers.children），
     * 標題橫跨底下所有欄位，本身不排序、不顯示資料。可以一直往下巢狀
     */
    children?: Column[];
    /**
     * 這一欄表頭 <th> 的屬性（同 Vuetify 的 headerProps）：class、style、title、data-* 都可以。
     * class 或 style 裡有底色、文字色時，取代表格預設的表頭顏色 —— 例如 { class: 'bg-success-subtle text-success-on-subtle' }
     */
    headerProps?: Record<string, any>;
    /**
     * 整欄的顏色：表頭用這個色系的淡底與深色字，儲存格加上同色系的半透明淡底（斑馬紋、hover 仍看得出來）。
     * 設在群組欄時底下所有欄位一起變色（子欄位可以再指定別的顏色）；深淺主題自動切換
     */
    color?: ColumnColor;
    /** 這一欄每個儲存格 <td> 的屬性（同 Vuetify 的 cellProps）；給函式時依那一列決定 */
    cellProps?: Record<string, any> | ((ctx: CellContext) => Record<string, any> | undefined);
    /**
     * 固定欄：橫向捲動時固定在左側（'start'）或右側（'end'）；也接受 'left' / 'right' / true（= start）。
     * 設在最上層欄位（含群組）；固定在左的自動排到最前面、右的排到最後面
     */
    fixed?: ColumnFixed;
    /**
     * 欄名旁的篩選；沒寫的看整張表的 filterable。true 照內容決定：文字給勾選清單，數字、日期給範圍；
     * 也可以指定 'list'（勾選清單）、'range'（從～到）、'text'（包含哪些字）
     */
    filterable?: boolean | FilterKind;
    /** 勾選清單的選項：要用別的名稱、固定順序，或 remote 時列出全部（前端只有這一頁的資料） */
    filterOptions?: (SelectOption<string | number | boolean> | string | number)[];
    /** 合計列：這一欄的彙總方式；有任何欄位設定時，表格底部出現合計列 */
    summary?: SummaryType | ((values: unknown[], rows: DataRow[]) => unknown);
    /** 合計值的顯示格式；不給時數字依語系加千分位、最多 2 位小數 */
    summaryFormat?: (value: unknown) => string;
    /**
     * 行內編輯：這一欄的格子可以直接改（需要 key）。給函式時依那一列決定（例如已結案的列不能改）。
     * 改完送出 cell-change，表格不會自己改資料 —— 由父層更新 data
     */
    editable?: boolean | ((item: DataRow) => boolean);
    /** 編輯器：文字（預設）、數字、下拉 */
    editor?: 'text' | 'number' | 'select';
    /** editor 為 'select' 時的選項 */
    editOptions?: {
        label: string;
        value: string | number;
    }[];
    /**
     * 送出前檢查：回傳字串（錯誤訊息）或 false 時不送出，留在編輯狀態並顯示訊息；
     * 回傳 true / undefined 表示通過
     */
    validate?: (value: unknown, item: DataRow) => string | boolean | undefined | void;
}
/** cell-change 事件內容 */
export interface CellChangeEvent {
    item: DataRow;
    key: string;
    value: unknown;
    oldValue: unknown;
    column: Column;
    index: number;
}
export type ColumnFixed = 'start' | 'end' | 'left' | 'right' | boolean;
/** 內建的合計方式：加總、平均、最小、最大、非空值筆數 */
export type SummaryType = 'sum' | 'avg' | 'min' | 'max' | 'count';
export type ColumnAlign = 'start' | 'center' | 'end' | 'left' | 'right';
/** 欄位顏色（語意色） */
export type ColumnColor = 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
/** cellProps 函式拿到的內容 */
export interface CellContext {
    item: DataRow;
    value: unknown;
    column: Column;
    index: number;
}
export type RowKey = string | number;
export interface SortItem {
    key: string;
    direction: 'asc' | 'desc';
}
export interface DefaultSort {
    column: string | null;
    direction: 'asc' | 'desc';
}
/** remote 模式下，任何會影響查詢的變動都會送出這個 payload（交給 API） */
export interface ChangeEvent {
    page: number;
    pageSize: number;
    sortColumns: SortItem[];
    query: string;
    /** 每一欄的篩選：欄位的 key 對應勾選的值（沒有資料的是 null）、包含的字，或 { from, to } */
    filters: ColumnFilters;
    /** 這次是因為什麼而變動 */
    reason: 'page' | 'pageSize' | 'sort' | 'search' | 'filter';
}
export interface SortEvent {
    sortColumns: SortItem[];
    column: string | null;
    direction: 'asc' | 'desc';
    columnConfig: Column;
    enabledColumns: string[];
}
type __VLS_Props = {
    data?: DataRow[];
    columns?: Column[];
    /** 搜尋框；頁面自己有查詢條件、資料只有幾筆時關掉 */
    searchable?: boolean;
    /** 分頁；關掉就一次列出全部，也不顯示總筆數。資料多時不要關（每一列都會畫出來），或改用 virtual */
    paginated?: boolean;
    /** 點欄名排序；個別欄位另外用 column.sortable 決定 */
    sortable?: boolean;
    searchPlaceholder?: string;
    noDataText?: string;
    defaultPageSize?: number;
    customFilter?: ((data: DataRow[], query: string) => DataRow[]) | null;
    defaultSort?: DefaultSort;
    paginationPosition?: 'top' | 'bottom' | 'both';
    /**
     * 分頁導航（<nav>）的名稱。同一頁有多個表格時請各給一個（例如「工單分頁」），
     * 螢幕閱讀器的地標清單才分得出是哪個表格的分頁（WCAG landmark 名稱要唯一）。
     */
    paginationLabel?: string;
    containerBgColor?: string;
    containerRounded?: string;
    containerShadow?: string;
    headerBgGradient?: string;
    headerTextColor?: string;
    /** 群組表頭（有 children 的欄位）的文字顏色 */
    groupHeaderTextColor?: string;
    evenRowBgColor?: string;
    hoverRowBgColor?: string;
    controlBgColor?: string;
    bottomControlBgColor?: string;
    fontSize?: string;
    /** 每列的唯一鍵：欄位名或函式。勾選 / 展開跨頁保留都靠它（預設 'id'，沒有時退回列序） */
    rowKey?: string | ((row: DataRow) => RowKey);
    /** 勾選列：true 為多選（含全選本頁），'single' 為單選 */
    selectable?: boolean | 'single';
    /** 已勾選的鍵（v-model:selected-keys） */
    selectedKeys?: RowKey[];
    /** 哪些列可以勾（例如已結案的不給勾） */
    isRowSelectable?: (row: DataRow) => boolean;
    /** 上方顯示「已選 N 筆 / 清除」摘要；改用 ChptBulkActionBar 時關掉，避免重複顯示與報讀 */
    selectionSummary?: boolean;
    /** 已展開的鍵（v-model:expanded-keys）；有 #expand 插槽才會出現展開欄 */
    expandedKeys?: RowKey[];
    /** 哪些列可以展開 */
    isRowExpandable?: (row: DataRow) => boolean;
    /** 伺服器端模式：不在前端過濾 / 排序 / 分頁，改送 change 事件，data 只放當頁 */
    remote?: boolean;
    /** 伺服器端模式的總筆數（分頁用） */
    total?: number;
    /** 載入中：表格蓋上半透明遮罩與 Spinner，並設 aria-busy */
    loading?: boolean;
    loadingText?: string;
    /**
     * 表格的無障礙名稱（螢幕閱讀器讀「員工清單 表格」）；也用來命名可捲動的區域。
     * 一頁有多個表格時請給，否則只聽得到「表格」分不出是哪一個
     */
    ariaLabel?: string;
    /** 可拖曳調整欄寬（也可 Tab 到把手用 ← → 調整，雙擊還原） */
    resizable?: boolean;
    /** 每列額外的 class（例如依狀態上色） */
    rowClass?: string | ((row: DataRow, index: number) => string | Record<string, boolean> | undefined);
    /**
     * 虛擬捲動：不分頁，表身固定高度可上下捲，只畫看得到的列（上萬筆也順）。
     * 每一列固定 rowHeight 高 —— 這是能直接算出捲動位置的前提；展開的明細列高度會自動量測
     */
    virtual?: boolean;
    /** virtual 時表格（含表頭）的高度（CSS 值） */
    height?: string;
    /** virtual 時每一列的高度（px）。儲存格內容比這個高時會撐高列、捲動位置會偏移，請配合內容設定 */
    rowHeight?: number;
    /** virtual 時可視範圍上下各多畫幾列（捲快時不會看到空白） */
    overscan?: number;
    /** virtual 時距離底部多少 px 送出 reach-bottom（無限捲動載入下一批） */
    reachBottomThreshold?: number;
    /** 欄名旁顯示篩選鈕（需要 key）；個別欄位另外用 column.filterable 決定 */
    filterable?: boolean;
    /** 每一欄的篩選（v-model:filters），例如 { status: ['異常', null], qty: { from: 100 }, name: '馬達' } */
    filters?: ColumnFilters;
    /** 正在篩選的欄位列在表格上方，可以一個一個取消；自己用 ChptActiveFilters 列出來時關掉 */
    filterSummary?: boolean;
    /** 右上角顯示「欄位」按鈕，讓使用者勾選要顯示的欄位 */
    columnSettings?: boolean;
    /** 隱藏的欄位（欄位的 key，沒有 key 時用 title；v-model:hidden-columns） */
    hiddenColumns?: string[];
    /**
     * 把隱藏的欄位與拖曳過的欄寬記在瀏覽器（localStorage，鍵為 chpt-table:{persistKey}），
     * 重新整理後還在。同一個系統裡每張表格給不同的值
     */
    persistKey?: string;
    /**
     * 樹狀資料（例如 BOM 階層）：childrenKey 裡的子列縮排顯示在父列下方，第一欄有展開 / 收合鈕。
     * 排序在同一層的兄弟之間進行；搜尋保留符合的列與它的上層並自動展開；分頁以最上層計算。
     * 請給 rowKey（展開狀態、勾選都靠它）
     */
    tree?: boolean;
    /** 子列的欄位名稱 */
    childrenKey?: string;
    /** 已展開的樹節點（v-model:tree-expanded-keys） */
    treeExpandedKeys?: RowKey[];
    /** 一開始全部展開（沒給 treeExpandedKeys 時） */
    defaultExpandAll?: boolean;
    /** 每一層的縮排（px） */
    treeIndent?: number;
    /** 合計列第一格的文字（預設取語系：合計） */
    summaryLabel?: string;
    /** 合計的範圍：all 為篩選後的全部資料（預設）、page 為目前這一頁 */
    summaryScope?: 'all' | 'page';
    /** 可編輯的格子怎麼開始編輯：雙擊（預設，單擊仍可選列 / 觸發 row-click）或單擊。鍵盤一律是 Enter / F2 */
    editTrigger?: 'dblclick' | 'click';
};
declare function resetColumnSettings(): void;
declare function performSearch(): void;
declare function clearSelection(): void;
/** 捲到第 index 列（篩選、排序後的順序）；index 超出範圍時夾到兩端 */
declare function scrollToIndex(index: number): void;
/** 捲到某個列鍵；找不到時回傳 false */
declare function scrollToKey(key: RowKey): boolean;
declare var __VLS_1: {
    keys: RowKey[];
    rows: DataRow[];
    clear: typeof clearSelection;
}, __VLS_3: {}, __VLS_21: {}, __VLS_39: {
    item: DataRow;
    index: number;
}, __VLS_41: {
    item: DataRow;
    column: Column;
    value: unknown;
}, __VLS_43: {
    item: DataRow;
    column: Column;
    value: unknown;
}, __VLS_45: {
    item: DataRow;
    column: Column;
    value: unknown;
}, __VLS_47: {
    item: DataRow;
    index: number;
}, __VLS_55: {
    column: Column;
    value: unknown;
    rows: DataRow[];
}, __VLS_57: {}, __VLS_64: {}, __VLS_74: {}, __VLS_76: {};
type __VLS_Slots = {} & {
    'selection-actions'?: (props: typeof __VLS_1) => any;
} & {
    'left-controls'?: (props: typeof __VLS_3) => any;
} & {
    'right-controls'?: (props: typeof __VLS_21) => any;
} & {
    'table-row'?: (props: typeof __VLS_39) => any;
} & {
    cell?: (props: typeof __VLS_41) => any;
} & {
    cell?: (props: typeof __VLS_43) => any;
} & {
    cell?: (props: typeof __VLS_45) => any;
} & {
    expand?: (props: typeof __VLS_47) => any;
} & {
    'summary-cell'?: (props: typeof __VLS_55) => any;
} & {
    footer?: (props: typeof __VLS_57) => any;
} & {
    'bottom-left-controls'?: (props: typeof __VLS_64) => any;
} & {
    'bottom-right-controls'?: (props: typeof __VLS_74) => any;
} & {
    modals?: (props: typeof __VLS_76) => any;
};
declare const __VLS_base: import("vue").DefineComponent<__VLS_Props, {
    clearSelection: typeof clearSelection;
    /** virtual 時捲到第 index 列（篩選、排序後的順序） */
    scrollToIndex: typeof scrollToIndex;
    /** virtual 時捲到某個列鍵；找不到回傳 false */
    scrollToKey: typeof scrollToKey;
    /** 樹狀：全部展開 / 全部收合 */
    expandAllTree: () => void;
    /** 欄位設定：還原成全部顯示、預設欄寬 */
    resetColumnSettings: typeof resetColumnSettings;
    collapseAllTree: () => void;
    selectedRows: import("vue").ComputedRef<DataRow[]>;
    refresh: typeof performSearch;
    resetPage: () => void;
    resetSort: () => void;
    /** 取消每一欄的篩選 */
    clearFilters: () => void;
    clearEnabledSort: () => void;
    enableColumnSort: (columnKey: string) => void;
    setSorting: (column: string | null, direction: "asc" | "desc") => void;
    addSort: (column: string, direction: "asc" | "desc") => void;
    filteredData: import("vue").ComputedRef<DataRow[]>;
    sortedAndFilteredData: import("vue").ComputedRef<DataRow[]>;
    paginatedData: import("vue").ComputedRef<DataRow[]>;
    currentPage: import("vue").Ref<number, number>;
    pageSize: import("vue").Ref<number, number>;
    totalPages: import("vue").ComputedRef<number>;
    startIndex: import("vue").ComputedRef<number>;
    endIndex: import("vue").ComputedRef<number>;
    sortColumns: import("vue").Ref<{
        key: string;
        direction: "asc" | "desc";
    }[], SortItem[] | {
        key: string;
        direction: "asc" | "desc";
    }[]>;
    sortColumn: import("vue").ComputedRef<string | null>;
    sortDirection: import("vue").ComputedRef<"desc" | "asc">;
    enabledSortColumns: import("vue").Ref<Set<string> & Omit<Set<string>, keyof Set<any>>, Set<string> | (Set<string> & Omit<Set<string>, keyof Set<any>>)>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    change: (info: ChangeEvent) => any;
    search: (query: string) => any;
    sort: (info: SortEvent) => any;
    "cell-change": (info: CellChangeEvent) => any;
    "selection-change": (keys: RowKey[], rows: DataRow[]) => any;
    "update:page": (page: number) => any;
    "update:pageSize": (pageSize: number) => any;
    "update:selectedKeys": (keys: RowKey[]) => any;
    "update:expandedKeys": (keys: RowKey[]) => any;
    "row-click": (row: DataRow, index: number, event: KeyboardEvent | MouseEvent) => any;
    "column-resize": (info: {
        key: string;
        width: number;
    }) => any;
    "reach-bottom": () => any;
    "update:treeExpandedKeys": (keys: RowKey[]) => any;
    "update:filters": (filters: ColumnFilters) => any;
    "update:hiddenColumns": (keys: string[]) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onChange?: ((info: ChangeEvent) => any) | undefined;
    onSearch?: ((query: string) => any) | undefined;
    onSort?: ((info: SortEvent) => any) | undefined;
    "onCell-change"?: ((info: CellChangeEvent) => any) | undefined;
    "onSelection-change"?: ((keys: RowKey[], rows: DataRow[]) => any) | undefined;
    "onUpdate:page"?: ((page: number) => any) | undefined;
    "onUpdate:pageSize"?: ((pageSize: number) => any) | undefined;
    "onUpdate:selectedKeys"?: ((keys: RowKey[]) => any) | undefined;
    "onUpdate:expandedKeys"?: ((keys: RowKey[]) => any) | undefined;
    "onRow-click"?: ((row: DataRow, index: number, event: KeyboardEvent | MouseEvent) => any) | undefined;
    "onColumn-resize"?: ((info: {
        key: string;
        width: number;
    }) => any) | undefined;
    "onReach-bottom"?: (() => any) | undefined;
    "onUpdate:treeExpandedKeys"?: ((keys: RowKey[]) => any) | undefined;
    "onUpdate:filters"?: ((filters: ColumnFilters) => any) | undefined;
    "onUpdate:hiddenColumns"?: ((keys: string[]) => any) | undefined;
}>, {
    data: DataRow[];
    total: number;
    columns: Column[];
    loading: boolean;
    searchPlaceholder: string;
    sortable: boolean;
    columnSettings: boolean;
    tree: boolean;
    height: string;
    filters: ColumnFilters;
    ariaLabel: string;
    filterable: boolean;
    remote: boolean;
    virtual: boolean;
    searchable: boolean;
    rowHeight: number;
    fontSize: string;
    resizable: boolean;
    headerTextColor: string;
    loadingText: string;
    expandedKeys: RowKey[];
    rowClass: string | ((row: DataRow, index: number) => string | Record<string, boolean> | undefined);
    persistKey: string;
    defaultPageSize: number;
    paginated: boolean;
    noDataText: string;
    customFilter: ((data: DataRow[], query: string) => DataRow[]) | null;
    defaultSort: DefaultSort;
    paginationPosition: "top" | "bottom" | "both";
    paginationLabel: string;
    containerBgColor: string;
    containerRounded: string;
    containerShadow: string;
    headerBgGradient: string;
    groupHeaderTextColor: string;
    evenRowBgColor: string;
    hoverRowBgColor: string;
    controlBgColor: string;
    bottomControlBgColor: string;
    rowKey: string | ((row: DataRow) => RowKey);
    selectable: boolean | "single";
    selectedKeys: RowKey[];
    isRowSelectable: (row: DataRow) => boolean;
    selectionSummary: boolean;
    isRowExpandable: (row: DataRow) => boolean;
    overscan: number;
    reachBottomThreshold: number;
    filterSummary: boolean;
    hiddenColumns: string[];
    childrenKey: string;
    treeExpandedKeys: RowKey[];
    defaultExpandAll: boolean;
    treeIndent: number;
    summaryLabel: string;
    summaryScope: "all" | "page";
    editTrigger: "dblclick" | "click";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
