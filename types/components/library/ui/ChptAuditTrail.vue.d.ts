import { type AuditChange, type AuditEntry } from '../shared/auditTrail';
export interface ChptAuditTrailProps {
    /** 紀錄（順序不拘，元件依時間由新到舊排列） */
    entries: AuditEntry[];
    /** 標題 */
    title?: string;
    /** 欄位 key → 顯示名稱（變更本身有 label 時以 label 為準） */
    fieldLabels?: Record<string, string>;
    /** 值的顯示方式；不給時：空值顯示「（空）」、布林顯示是 / 否、日期顯示 YYYY-MM-DD HH:mm、物件顯示 JSON */
    formatValue?: (value: unknown, field: string) => string;
    /** 顯示還原按鈕（送出 revert / revert-version 事件） */
    revertable?: boolean;
    /** 可勾選兩筆比較版本 */
    compare?: boolean;
    /** 一次顯示幾筆（其餘按「顯示更多」） */
    pageSize?: number;
    /** 時間軸最大高度（px） */
    maxHeight?: number;
    /** 判斷「今天 / 昨天」用的現在時間 */
    now?: number | string | Date;
    /** 匯出檔名（不含副檔名） */
    filename?: string;
}
/** 匯出目前篩選後的紀錄：每個欄位變更一列（沒有變更的紀錄一列） */
declare function exportCsv(filename?: string): void;
declare const __VLS_export: import("vue").DefineComponent<ChptAuditTrailProps, {
    /** 某一筆之後的完整欄位值（null：初始狀態） */
    snapshot: (id: string | null) => Record<string, any>;
    /** 匯出目前篩選後的紀錄 */
    exportCsv: typeof exportCsv;
    /** 設定要比較的兩筆紀錄 id */
    compareWith: (a: string, b: string) => string[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    revert: (payload: {
        entry: AuditEntry;
        change: AuditChange;
    }) => any;
    "revert-version": (payload: {
        entry: AuditEntry | null;
        snapshot: Record<string, any>;
    }) => any;
}, string, import("vue").PublicProps, Readonly<ChptAuditTrailProps> & Readonly<{
    onRevert?: ((payload: {
        entry: AuditEntry;
        change: AuditChange;
    }) => any) | undefined;
    "onRevert-version"?: ((payload: {
        entry: AuditEntry | null;
        snapshot: Record<string, any>;
    }) => any) | undefined;
}>, {
    title: string;
    now: number | string | Date;
    maxHeight: number;
    filename: string;
    fieldLabels: Record<string, string>;
    formatValue: (value: unknown, field: string) => string;
    revertable: boolean;
    compare: boolean;
    pageSize: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
