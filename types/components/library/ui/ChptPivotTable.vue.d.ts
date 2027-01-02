import { type PivotConfig, type PivotField, type PivotRecord, type PivotValue } from '../shared/pivot';
/**
 * ChptPivotTable（CHPT 主題） - 樞紐分析表
 *
 * 用途：交叉分析 —— 不良數依「線 × 不良代碼」、產量依「日期 × 機台」、工時依「部門 × 月份」。
 *   - 欄位拖到列、欄、值（或用按鈕；鍵盤可操作），v-model:config 記住目前的設定
 *   - 值：加總、平均、計數、最小、最大、不重複計數；可以同時好幾個值
 *   - 列可以多層，每一層有小計、可展開 / 收合；欄展開到最後一層，另有總計欄與總計列
 *   - 熱度：依數值深淺上色（每個值欄位各自比較）
 *   - 匯出 CSV（最後一層的列 + 總計）；列很多時只畫看得到的部分
 */
interface ChptPivotTableProps {
    /** 原始資料（每筆一個物件） */
    data: PivotRecord[];
    /** 可用的欄位 */
    fields: PivotField[];
    /** v-model:config：列、欄、值 */
    config?: PivotConfig;
    /** 顯示欄位設定 */
    configurable?: boolean;
    /** 熱度上色 */
    heatmap?: boolean;
    showTotals?: boolean;
    /** 表格最大高度（px）；0 為不限（不限時不做虛擬捲動） */
    maxHeight?: number;
    /** 預設展開幾層（Infinity 全部展開） */
    defaultExpandDepth?: number;
    /** 匯出檔名（不含副檔名） */
    filename?: string;
    label?: string;
}
declare function expandAll(): void;
declare function collapseAll(): void;
declare function exportCsv(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptPivotTableProps, {
    expandAll: typeof expandAll;
    collapseAll: typeof collapseAll;
    exportCsv: typeof exportCsv;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:config": (value: PivotConfig) => any;
    "cell-click": (payload: {
        rowPath: string[];
        colKey: string[] | null;
        value: PivotValue;
        result: number | null;
    }) => any;
}, string, import("vue").PublicProps, Readonly<ChptPivotTableProps> & Readonly<{
    "onUpdate:config"?: ((value: PivotConfig) => any) | undefined;
    "onCell-click"?: ((payload: {
        rowPath: string[];
        colKey: string[] | null;
        value: PivotValue;
        result: number | null;
    }) => any) | undefined;
}>, {
    label: string;
    heatmap: boolean;
    config: PivotConfig;
    maxHeight: number;
    filename: string;
    defaultExpandDepth: number;
    configurable: boolean;
    showTotals: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
