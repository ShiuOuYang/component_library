import type { CsvColumn } from './chartExport';
export type DataRow = Record<string, any>;
export interface ChartFrameColumn extends CsvColumn {
    /** 資料表裡的寫法；CSV 與複製仍用原始值 */
    format?: (value: unknown, row: DataRow) => string;
}
export interface DataTableColumn {
    key: string;
    title: string;
    /** 整欄都是數字：靠右、先由大到小排 */
    numeric: boolean;
    text: (row: DataRow) => string;
}
export interface DataTableSort {
    key: string;
    dir: 'asc' | 'desc';
}
/**
 * 每一欄的標題與寫法
 * @description 數字照整欄最多的小數位數對齊；整欄都是 1900–2100 的整數當成年份，不加千分位（2,026 很怪）
 */
export declare function describeColumns(rows: readonly DataRow[], columns: readonly ChartFrameColumn[] | undefined, locale: string): DataTableColumn[];
/** 依一欄排序（不改原陣列）；沒有值的不論方向都排最後，同分維持原本的順序 */
export declare function sortRows<T extends DataRow>(rows: readonly T[], sort: DataTableSort, locale: string): T[];
type Cell = string | number;
/** 複製用：標題列 ＋ 原始值（貼到試算表還能計算） */
export declare function tableMatrix(rows: readonly DataRow[], columns?: readonly ChartFrameColumn[]): Cell[][];
/** 複製用的 HTML 表格：貼到信件或文件時是表格，不是一行用 tab 隔開的字 */
export declare function matrixHtml(matrix: readonly (readonly Cell[])[]): string;
export {};
