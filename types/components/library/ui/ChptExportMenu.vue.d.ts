import { type ExportColumn, type ExportFetchContext, type ExportFormatOption, type ExportScope } from '../shared/exportData';
export interface ChptExportMenuProps<T> {
    /** 欄位：順序、標題、自訂輸出值 */
    columns: ExportColumn<T>[];
    /** 目前頁的資料 */
    rows?: T[];
    /** 已選取的資料；給了才有「已選取」選項 */
    selected?: T[];
    /** 全部資料（前端已有）；給了才有「全部資料」選項 */
    allRows?: T[];
    /** 向後端取得全部資料；給了才有「全部資料」選項（優先於 allRows） */
    fetchAll?: (context: ExportFetchContext) => Promise<T[]>;
    /** 全部資料的筆數（顯示在選項上） */
    total?: number;
    /** 格式：'xlsx' | 'csv' 或自訂格式 */
    formats?: Array<'xlsx' | 'csv' | ExportFormatOption>;
    /** 檔名（不含副檔名），或依格式 / 範圍回傳檔名的函式 */
    filename?: string | ((context: {
        format: string;
        scope: ExportScope;
    }) => string);
    /** 檔名後面加上時間（-YYYYMMDD-HHmm） */
    timestamp?: boolean;
    /** Excel 工作表名稱 */
    sheetName?: string;
    /** 按鈕文字；預設「匯出」 */
    label?: string;
    size?: 'xs' | 'sm' | 'md';
    placement?: 'bottom-start' | 'bottom-end';
    disabled?: boolean;
}
declare const __VLS_export: <T>(__VLS_props: NonNullable<Awaited<typeof __VLS_setup>>["props"], __VLS_ctx?: __VLS_PrettifyLocal<Pick<NonNullable<Awaited<typeof __VLS_setup>>, "attrs" | "emit" | "slots">>, __VLS_exposed?: NonNullable<Awaited<typeof __VLS_setup>>["expose"], __VLS_setup?: Promise<{
    props: import("vue").PublicProps & __VLS_PrettifyLocal<ChptExportMenuProps<T> & {
        onCancel?: (() => any) | undefined;
        onError?: ((error: unknown) => any) | undefined;
        onExported?: ((payload: {
            format: string;
            scope: ExportScope;
            count: number;
        }) => any) | undefined;
    }> & (typeof globalThis extends {
        __VLS_PROPS_FALLBACK: infer P;
    } ? P : {});
    expose: (exposed: import("vue").ShallowUnwrapRef<{
        /** 直接匯出（不開面板），回傳是否成功 */
        run: (fmt?: string, sc?: ExportScope) => Promise<boolean>;
        cancel: () => void;
        busy: import("vue").Ref<boolean, boolean>;
    }>) => void;
    attrs: any;
    slots: {};
    emit: {
        (e: "exported", payload: {
            format: string;
            scope: ExportScope;
            count: number;
        }): void;
        (e: "error", error: unknown): void;
        (e: "cancel"): void;
    };
}>) => import("vue").VNode & {
    __ctx?: Awaited<typeof __VLS_setup>;
};
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_PrettifyLocal<T> = (T extends any ? {
    [K in keyof T]: T[K];
} : {
    [K in keyof T as K]: T[K];
}) & {};
