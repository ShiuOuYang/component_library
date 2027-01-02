export interface ExportColumn<T = Record<string, any>> {
    /** 欄位鍵（沒給 value 時讀 row[key]） */
    key: string;
    /** 標題；預設用 key */
    title?: string;
    /** 自訂輸出值 */
    value?: (row: T) => unknown;
    /** Excel 欄寬（字元數）；不給時依內容估算 */
    width?: number;
}
/** 一列 → 依欄位取值 */
export declare function exportCell<T>(row: T, column: ExportColumn<T>): unknown;
/** 資料列 → 二維陣列（第一列是標題），CSV / Excel 共用 */
export declare function toExportMatrix<T>(rows: readonly T[], columns: readonly ExportColumn<T>[]): unknown[][];
/** CSV Blob（含 BOM） */
export declare function exportCsvBlob<T>(rows: readonly T[], columns: readonly ExportColumn<T>[]): Blob;
export declare function exportCsv<T>(rows: readonly T[], columns: readonly ExportColumn<T>[], filename: string): void;
/** 欄寬（字元數）：取標題與前 200 列的最大寬度，限制在 6–60 */
export declare function estimateColumnWidths<T>(matrix: unknown[][], columns: readonly ExportColumn<T>[]): number[];
/** Excel 工作表名稱最多幾個字 @internal */
export declare const SHEET_NAME_MOST = 31;
/** Excel 收得下的工作表名稱：最多 31 字，不能有 [ ] : * ? / \，頭尾不能是單引號。沒有一個字能用的是空字串 */
export declare function sheetNameFrom(text: string): string;
/** 換成 Excel 收得下的工作表名稱；沒有一個字能用的是 Sheet1 */
export declare const safeSheetName: (name: string) => string;
/** 檔名補上副檔名（已經有的不重複加） @internal */
export declare function withExt(filename: string, ext: string): string;
export type ExportScope = 'page' | 'all' | 'selected';
/** 自訂格式執行時拿到的資訊 */
export interface ExportRunContext {
    columns: ExportColumn<never>[];
    /** 不含副檔名 */
    filename: string;
    scope: ExportScope;
    signal: AbortSignal;
}
/** ChptExportMenu 的自訂格式（例如列印、PDF、送到別的系統） */
export interface ExportFormatOption {
    value: string;
    label: string;
    icon?: string;
    run: (rows: unknown[], context: ExportRunContext) => void | Promise<void>;
}
/** ChptExportMenu 的 fetchAll 拿到的資訊 */
export interface ExportFetchContext {
    signal: AbortSignal;
    /** 回報進度：已載入筆數（與總筆數，知道的話） */
    onProgress: (loaded: number, total?: number) => void;
}
