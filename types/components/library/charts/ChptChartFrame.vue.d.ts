import type { TimeInput } from '../shared/relativeTime';
import { type ChartFrameColumn } from './utils/dataTable';
/**
 * ChptChartFrame（CHPT 主題） - 圖表外框
 *
 * 任何一張圖（組件庫的圖表、或自己畫的 SVG / Canvas）放進來，就有一致的：
 *   - 標題、說明、右上角的動作區
 *   - 載入中（半透明遮罩，舊的圖留在底下）、沒有資料、錯誤（附重試）
 *   - 匯出：PNG 圖片、SVG 向量圖（看得到的圖例、標題都在裡面，可直接貼進簡報）、CSV 資料；或直接複製到剪貼簿
 *   - 放大檢視：蓋滿整個視窗，圖表不重新掛載（選取、縮放都留著）
 *   - 資料表：切換成表格看確切數字，點標題排序
 *   - 資料更新時間，太久沒更新時提醒
 *
 * 圖表要跟著外框的寬度：圖表開 autoResize（或寬度給 100%），外框用 height 決定圖的高度，
 * 圖例、摘要那幾列扣掉後都給圖；真的放不下時在外框裡捲動。放大檢視時撐滿整個視窗。
 */
export type ChartFrameExportFormat = 'png' | 'svg' | 'csv';
export type ChartFrameView = 'chart' | 'table';
export interface ChptChartFrameProps {
    title?: string;
    /** 標題下方的說明（資料範圍、單位…） */
    description?: string;
    /** 圖表區的高度（CSS 值），圖表會配合；放不下時在外框裡捲動。不給時由內容決定 */
    height?: string;
    loading?: boolean;
    /** 沒有資料：顯示空狀態取代圖表 */
    empty?: boolean;
    emptyText?: string;
    /** 錯誤：true 顯示預設訊息，字串則顯示該訊息；附重試鈕（retry 事件） */
    error?: boolean | string;
    /**
     * 匯出選單：true 為 PNG + SVG（有 csvData 時加 CSV）；也可以指定格式，例如 ['png', 'csv']。
     * 載入中、錯誤、沒有資料時圖片匯出會停用
     */
    exportable?: boolean | ChartFrameExportFormat[];
    /** 下載檔名（不含副檔名）；不給時用 title，再沒有就是 chart */
    filename?: string;
    /** 圖的資料列：CSV 匯出、複製資料與資料表檢視都用它；給了才會出現 */
    csvData?: Record<string, any>[];
    /** 欄位與標題（format 只影響資料表裡的寫法）；不給時用第一列的所有欄位 */
    csvColumns?: ChartFrameColumn[];
    /** PNG 倍率（預設 2，投影也清楚） */
    exportScale?: number;
    /** 匯出圖片的底色；不給時取外框的底色（深色模式就是深底），'transparent' 為透明 */
    exportBackground?: string;
    /** false 時只送 export 事件、不自動下載（例如要上傳到伺服器） */
    autoDownload?: boolean;
    /** 選單多出「複製圖片」「複製資料」（資料要有 csvData）；瀏覽器不支援時不顯示 */
    copyable?: boolean;
    /** 可以切換成資料表看確切數字（要有 csvData） */
    viewSwitchable?: boolean;
    /** 目前看圖表或資料表（v-model:view） */
    view?: ChartFrameView;
    /** 可以放大到整個視窗 */
    expandable?: boolean;
    /** 是否放大（v-model:expanded） */
    expanded?: boolean;
    /** 資料更新時間，顯示「3 分鐘前更新」 */
    updatedAt?: TimeInput | null;
    /** 超過幾分鐘沒更新就提醒資料可能過時 */
    staleAfter?: number | null;
    /** 沒有 title 時整個區塊的名稱 */
    ariaLabel?: string;
}
declare function setExpanded(value: boolean): void;
declare function setView(value: ChartFrameView): void;
/** 產生匯出檔（不下載） */
declare function exportAs(format: ChartFrameExportFormat): Promise<Blob>;
/** 匯出並（autoDownload 時）下載；回傳 Blob，失敗時丟出錯誤 */
declare function download(format: ChartFrameExportFormat): Promise<Blob>;
/** 複製圖片或資料到剪貼簿；成功回傳 true */
declare function copy(type: 'image' | 'data'): Promise<boolean>;
declare function retry(): void;
declare var __VLS_7: {}, __VLS_14: {
    expanded: boolean;
    view: string;
}, __VLS_35: {
    message: string;
    retry: typeof retry;
}, __VLS_51: {}, __VLS_58: {
    expanded: boolean;
}, __VLS_74: {};
type __VLS_Slots = {} & {
    title?: (props: typeof __VLS_7) => any;
} & {
    actions?: (props: typeof __VLS_14) => any;
} & {
    error?: (props: typeof __VLS_35) => any;
} & {
    empty?: (props: typeof __VLS_51) => any;
} & {
    default?: (props: typeof __VLS_58) => any;
} & {
    footer?: (props: typeof __VLS_74) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptChartFrameProps, {
    /** 產生匯出檔（不下載） */
    exportAs: typeof exportAs;
    /** 匯出並下載（autoDownload 為 false 時只送 export 事件） */
    download: typeof download;
    /** 複製圖片或資料 */
    copy: typeof copy;
    setView: typeof setView;
    setExpanded: typeof setExpanded;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    copy: (payload: {
        type: "image" | "data";
        ok: boolean;
    }) => any;
    "export-error": (payload: {
        format: ChartFrameExportFormat;
        error: unknown;
    }) => any;
    export: (payload: {
        format: ChartFrameExportFormat;
        blob: Blob;
        filename: string;
    }) => any;
    "update:view": (view: ChartFrameView) => any;
    retry: () => any;
    "update:expanded": (expanded: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptChartFrameProps> & Readonly<{
    onCopy?: ((payload: {
        type: "image" | "data";
        ok: boolean;
    }) => any) | undefined;
    "onExport-error"?: ((payload: {
        format: ChartFrameExportFormat;
        error: unknown;
    }) => any) | undefined;
    onExport?: ((payload: {
        format: ChartFrameExportFormat;
        blob: Blob;
        filename: string;
    }) => any) | undefined;
    "onUpdate:view"?: ((view: ChartFrameView) => any) | undefined;
    onRetry?: (() => any) | undefined;
    "onUpdate:expanded"?: ((expanded: boolean) => any) | undefined;
}>, {
    error: boolean | string;
    title: string;
    view: ChartFrameView;
    empty: boolean;
    loading: boolean;
    height: string;
    ariaLabel: string;
    emptyText: string;
    expanded: boolean;
    description: string;
    filename: string;
    exportable: boolean | ChartFrameExportFormat[];
    copyable: boolean;
    exportBackground: string;
    expandable: boolean;
    updatedAt: TimeInput | null;
    staleAfter: number | null;
    csvData: Record<string, any>[];
    csvColumns: ChartFrameColumn[];
    exportScale: number;
    autoDownload: boolean;
    viewSwitchable: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
