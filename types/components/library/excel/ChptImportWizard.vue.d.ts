import { type ImportField } from '../shared/importWizard';
export interface ImportContext {
    fileName: string;
    /** 檔案裡的資料筆數 */
    total: number;
    /** 略過的有問題筆數 */
    skipped: number;
}
export interface ImportSummary {
    fileName: string;
    imported: number;
    skipped: number;
}
type __VLS_Props = {
    /** 要匯入的欄位 */
    fields: ImportField[];
    /** 實際匯入（打 API）；回傳 Promise 時等它完成，丟出錯誤會顯示並可重試 */
    submit?: (rows: Record<string, any>[], ctx: ImportContext) => unknown;
    accept?: string;
    /** 最多幾筆資料 */
    maxRows?: number;
    /** 檔案大小上限（bytes） */
    maxSize?: number;
    /** CSV 編碼；'auto'：UTF-8 失敗時用 Big5 */
    encoding?: string;
    /** 檢查步驟最多顯示幾筆 */
    previewLimit?: number;
    /** 有錯誤時允許只匯入正確的列 */
    allowSkipInvalid?: boolean;
    /** 範本檔名（不含副檔名）；空字串不顯示「下載範本」 */
    templateName?: string;
};
type __VLS_Slots = {
    done?: (props: {
        summary: ImportSummary;
    }) => unknown;
};
/** 載入檔案（拖放 / 選檔都走這裡；也可以從外部呼叫） */
declare function loadFile(file: File): Promise<boolean>;
/** 回到第一步 */
declare function reset(): void;
declare const __VLS_base: import("vue").DefineComponent<__VLS_Props, {
    loadFile: typeof loadFile;
    reset: typeof reset;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    import: (rows: Record<string, any>[], ctx: ImportContext) => any;
    complete: (summary: ImportSummary) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onImport?: ((rows: Record<string, any>[], ctx: ImportContext) => any) | undefined;
    onComplete?: ((summary: ImportSummary) => any) | undefined;
}>, {
    submit: (rows: Record<string, any>[], ctx: ImportContext) => unknown;
    accept: string;
    maxRows: number;
    maxSize: number;
    encoding: string;
    previewLimit: number;
    allowSkipInvalid: boolean;
    templateName: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
