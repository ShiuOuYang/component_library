/**
 * ChptExcelExporter（CHPT 主題）- 匯出 Excel
 *
 * 整合原 ExcelExporter：
 * - 完整 Props / Emits 型別定義
 * - 使用 ChptModal（window 模式）提供匯出選項
 * - 支援欄位選擇、工作表命名、儲存格樣式
 */
export type ExporterSize = 'xs' | 'sm' | 'md' | 'lg';
export type ExporterVariant = 'green' | 'blue' | 'primary' | 'outline' | 'soft';
export interface ExporterColumn {
    key: string;
    title?: string;
}
export interface ExporterCellStyle {
    row: number;
    col: string;
    style: object;
}
interface ChptExcelExporterProps {
    /** 格式化後要匯出的資料 */
    data?: Record<string, any>[];
    /** 欄位配置 */
    columns?: ExporterColumn[];
    /** 預設檔案名稱 */
    defaultFilename?: string;
    /** 預設工作表名稱 */
    defaultSheetName?: string;
    /** 是否顯示匯出選項 */
    showOptions?: boolean;
    /** 按鈕尺寸 */
    size?: ExporterSize;
    /** 按鈕樣式變體 */
    variant?: ExporterVariant;
    /** 按鈕文字 */
    buttonLabel?: string;
    /** 自訂按鈕 class */
    buttonClass?: string;
    /** 儲存格樣式配置 */
    cellStyles?: ExporterCellStyle[];
}
declare function performExport(): Promise<void>;
declare const __VLS_export: import("vue").DefineComponent<ChptExcelExporterProps, {
    exportExcel: typeof performExport;
    showExportOptions: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "export-start": () => any;
    "export-complete": (payload: {
        filename: string;
        recordCount: number;
    }) => any;
    "export-error": (error: unknown) => any;
}, string, import("vue").PublicProps, Readonly<ChptExcelExporterProps> & Readonly<{
    "onExport-start"?: (() => any) | undefined;
    "onExport-complete"?: ((payload: {
        filename: string;
        recordCount: number;
    }) => any) | undefined;
    "onExport-error"?: ((error: unknown) => any) | undefined;
}>, {
    data: Record<string, any>[];
    columns: ExporterColumn[];
    size: ExporterSize;
    variant: ExporterVariant;
    defaultFilename: string;
    defaultSheetName: string;
    showOptions: boolean;
    buttonLabel: string;
    buttonClass: string;
    cellStyles: ExporterCellStyle[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
