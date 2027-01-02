/**
 * ChptExcelUploader（CHPT 主題）- 匯入 Excel
 *
 * 整合原 ExcelUploader：
 * - 完整 Props / Emits 型別定義
 * - 選擇 .xlsx / .xls 並以 sheet_to_json 解析
 */
type UploaderSize = 'sm' | 'md';
type UploaderVariant = 'solid-green' | 'solid-blue' | 'solid-red' | 'outline-gray' | 'soft-blue' | 'ghost' | 'primary';
interface ChptExcelUploaderProps {
    /** 按鈕文字 */
    label?: string;
    /** 載入中文字 */
    loadingText?: string;
    /** input id */
    inputId?: string;
    /** 尺寸 */
    size?: UploaderSize;
    /** 樣式變體 */
    variant?: UploaderVariant;
    /** 自訂 class */
    customClass?: string;
    /** 顯示檔案名稱 */
    showFileName?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptExcelUploaderProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    error: (message: string) => any;
    "data-loaded": (data: unknown[]) => any;
    "upload-start": () => any;
    "upload-success": () => any;
    "upload-error": (error: unknown) => any;
}, string, import("vue").PublicProps, Readonly<ChptExcelUploaderProps> & Readonly<{
    onError?: ((message: string) => any) | undefined;
    "onData-loaded"?: ((data: unknown[]) => any) | undefined;
    "onUpload-start"?: (() => any) | undefined;
    "onUpload-success"?: (() => any) | undefined;
    "onUpload-error"?: ((error: unknown) => any) | undefined;
}>, {
    label: string;
    size: UploaderSize;
    inputId: string;
    variant: UploaderVariant;
    loadingText: string;
    customClass: string;
    showFileName: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
