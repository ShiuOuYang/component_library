import { type StockCountSummary, type StockCounts, type StockItem, type StockTolerance } from '../shared/stockCount';
interface ChptStockCountProps {
    /** 盤點清單 */
    items: StockItem[];
    /** 實盤數量（料號 → 數量） */
    modelValue?: StockCounts;
    /** 容差；null 表示要完全相符 */
    tolerance?: StockTolerance | null;
    /** 盲盤（不顯示帳面數量與差異） */
    blind?: boolean;
    /** 掃描：locate 跳到該項；increment 每掃一次 +1 */
    scanMode?: 'locate' | 'increment';
    /** 整頁監聽掃描槍 */
    listen?: boolean;
    /** 小數位數 */
    decimals?: number;
    /** 清單最大高度（CSS） */
    maxHeight?: string;
    /** 顯示匯出按鈕 */
    exportable?: boolean;
    /** 匯出檔名（不含副檔名） */
    filename?: string;
    /** 提示音 */
    sound?: boolean;
    /** 停用 */
    disabled?: boolean;
}
declare function setCount(code: string, qty: number | null): void;
/** 掃到或輸入一個條碼：找到時跳過去（increment 模式 +1），回傳品項 */
declare function locate(code: string): StockItem | undefined;
declare function exportFile(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptStockCountProps, {
    locate: typeof locate;
    summary: import("vue").ComputedRef<StockCountSummary>;
    setCount: typeof setCount;
    exportFile: typeof exportFile;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    count: (item: StockItem, qty: number | null) => any;
    scan: (code: string, item: StockItem | undefined) => any;
    "update:modelValue": (counts: StockCounts) => any;
    complete: (summary: StockCountSummary) => any;
}, string, import("vue").PublicProps, Readonly<ChptStockCountProps> & Readonly<{
    onCount?: ((item: StockItem, qty: number | null) => any) | undefined;
    onScan?: ((code: string, item: StockItem | undefined) => any) | undefined;
    "onUpdate:modelValue"?: ((counts: StockCounts) => any) | undefined;
    onComplete?: ((summary: StockCountSummary) => any) | undefined;
}>, {
    disabled: boolean;
    tolerance: StockTolerance | null;
    modelValue: StockCounts;
    decimals: number;
    maxHeight: string;
    filename: string;
    exportable: boolean;
    sound: boolean;
    listen: boolean;
    blind: boolean;
    scanMode: "locate" | "increment";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
