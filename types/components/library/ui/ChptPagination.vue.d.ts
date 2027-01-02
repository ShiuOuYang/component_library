/**
 * ChptPagination（CHPT 主題） - 分頁元件
 *
 * 整合原 Pagination 與 PaginationControls 兩種分頁風格：
 * - variant="full"：完整分頁（頁碼按鈕 + 省略號 + 每頁筆數下拉 + 顯示範圍）
 * - variant="compact"：精簡控制（第一/上/下/最後一頁 + 當前頁輸入 + 每頁筆數）
 *
 * 特性：
 * - v-model:current-page / v-model:items-per-page 雙向綁定
 * - 完整 Props / Emits 型別定義
 */
type ChptPaginationVariant = 'full' | 'compact';
interface ChptPaginationProps {
    /** 導航的名稱；同一頁有兩個分頁時要各自取不同名稱（預設取 locale） */
    ariaLabel?: string;
    /** 分頁風格 */
    variant?: ChptPaginationVariant;
    /** 目前頁數（v-model:current-page） */
    currentPage?: number;
    /** 每頁筆數（v-model:items-per-page） */
    itemsPerPage?: number;
    /** 總資料數 */
    totalItems?: number;
    /** full 模式：每頁筆數選項 */
    pageSizeOptions?: number[];
    /** 是否顯示總數摘要 */
    showSummary?: boolean;
    /** 是否顯示每頁筆數選擇器 */
    showPageSize?: boolean;
    /** compact 模式：背景色 class */
    bgColor?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptPaginationProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (page: number) => any;
    "update:currentPage": (value: number) => any;
    "update:itemsPerPage": (value: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptPaginationProps> & Readonly<{
    onChange?: ((page: number) => any) | undefined;
    "onUpdate:currentPage"?: ((value: number) => any) | undefined;
    "onUpdate:itemsPerPage"?: ((value: number) => any) | undefined;
}>, {
    ariaLabel: string;
    bgColor: string;
    variant: ChptPaginationVariant;
    currentPage: number;
    itemsPerPage: number;
    totalItems: number;
    pageSizeOptions: number[];
    showSummary: boolean;
    showPageSize: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
