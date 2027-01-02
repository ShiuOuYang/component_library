import { type CellRange } from '../formula/cellRef';
import { type StructuralChange } from '../formula/refRewrite';
import { type MergeRange } from '../sheetOps';
import { type CellAlign } from '../values';
import { type TextMeter, type WideText } from '../../shared/useTextMeter';
import type { Found, TextFinder } from './find';
import type { SortLook } from './sorting';
import type { Summary } from './summary';
/**
 * Excel 編輯器的工作表：每一格的內容、公式的值、復原。
 *
 * 一格改了就換一個新的物件，原本那個不動。所以復原只要記「換掉之前是哪一個」，畫面也只重畫換掉的那一列。
 *
 * ⚠️ 原本每改一格就把整張表複製一份留著復原，再把每一格都走一遍看有沒有變：
 *    兩千列九欄，按一次 Enter 要等四分之一秒。
 */
export interface CellStyle {
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    color?: string;
    bg?: string;
    align?: CellAlign;
    numFmt?: string;
}
/** 一格。要改就換一個新的 */
export interface CellData {
    /** 原始輸入（可能為公式 `=SUM(...)`） */
    readonly raw?: string | number;
    /** 儲存格樣式 */
    readonly style?: Readonly<CellStyle>;
}
export type Cells = Record<string, CellData>;
/** 內容用 `put`、`replace` 改，復原才記得住；其他的也是整個換掉，不就地改 */
export interface SheetData {
    name: string;
    /** 以 "A1" 為鍵的儲存格 */
    cells: Readonly<Cells>;
    /** 欄寬（index -> px） */
    colWidths: Readonly<Record<number, number>>;
    /** 列高（rowIndex -> px） */
    rowHeights: Readonly<Record<number, number>>;
    /** 合併範圍：左上角鍵 -> { r, c, rows, cols } */
    merges: Readonly<Record<string, MergeRange>>;
    /** 凍結列數 / 欄數 */
    freezeRows: number;
    freezeCols: number;
    /** 內容放到第幾列、第幾欄。清掉也不變少：正在看的那幾列不會突然不見 */
    rows: number;
    cols: number;
}
/** 內容以外的 */
type Layout = Omit<SheetData, 'cells'>;
/** 一張工作表改之前的樣子 */
interface Before {
    sheet: SheetData;
    layout: Layout;
    /** 改到的格子，改之前是什麼 */
    cells: Map<string, CellData | undefined>;
    /** 整張換掉的（插入一列）：換掉之前那一份 */
    all?: Cells;
}
/** 一步 */
interface Step {
    /** 復原之後要看哪一張：動作所在的那一張 */
    from: SheetData;
    /** 重做之後要看哪一張：新增、複製的是新的那一張，刪除的是它旁邊那一張 */
    to: SheetData;
    /** 動作所在的工作表，和一起改到的：別張表裡指向它的公式 */
    before: Before[];
    /** 新增、刪除、換位置的：原本有哪幾張 */
    sheets?: SheetData[];
    /** 插入、刪除了哪幾列（欄） */
    change?: StructuralChange;
    /** 剪下的貼上了 */
    moved?: boolean;
}
export declare const rawCells: (sheet: SheetData) => Cells;
export declare const isFilled: (value: unknown) => boolean;
/** 合併範圍蓋住的格子裡有內容：畫面上看不到，加總、匯出卻算進去 */
export declare function hides({ r, c, rows, cols }: MergeRange, filled: (r: number, c: number) => boolean): boolean;
/** 換掉內容，格式留著；沒有內容也沒有格式就不用留 */
export declare function withRaw(cell: CellData | undefined, raw: string | number): CellData | undefined;
/** 拿掉格式，內容留著 */
export declare const withoutStyle: (cell: CellData | undefined) => CellData | undefined;
/** 沒有指定數字格式的，照 numFmt */
export declare const withFormat: (cell: CellData | undefined, numFmt?: string) => CellData | undefined;
/** 公式改寫過；不是公式、沒有變的是同一個 */
export declare function withFormula(cell: CellData | undefined, change: (formula: string) => string): CellData | undefined;
/** 同一格搬到 dr 列、dc 欄之外：公式的相對參照跟著平移 */
export declare const movedBy: (cell: CellData | undefined, dr: number, dc: number) => CellData | undefined;
/**
 * @param first 第一張工作表的名稱
 * @param formulas 要不要算公式；不算的話照原樣顯示
 */
export declare function useSheets(first: string, formulas: () => boolean): {
    sheets: import("vue").Reactive<SheetData[]>;
    valueOf: (sheet: SheetData, r: number, c: number) => string | number;
    textOf: (sheet: SheetData, r: number, c: number) => string | number;
    alignOf: (sheet: SheetData, r: number, c: number) => CellAlign;
    resultOf: (sheet: SheetData, r: number, c: number) => CellData;
    rowsOf: (sheet: SheetData) => Record<string, any>[];
    load: (sheet: SheetData, data: readonly Record<string, any>[], cols: number) => string[];
    begin: (sheet: SheetData) => Step;
    put: (sheet: SheetData, r: number, c: number, cell?: CellData) => void;
    adjust: (sheet: SheetData, layout: Partial<Layout>) => void;
    rewrite: (change: (cells: Cells, sheet: SheetData) => Cells, except?: SheetData) => void;
    reshape: (sheet: SheetData, change: StructuralChange) => void;
    restructure: (sheet: SheetData, change: StructuralChange) => void;
    undo: () => SheetData | undefined;
    redo: () => SheetData | undefined;
    cancel: () => void;
    follow: (sheet: SheetData, range: CellRange, since: Step | undefined) => CellRange | null;
    rename: (sheet: SheetData, name: string) => void;
    add: (name: string, at: SheetData) => SheetData;
    duplicate: (sheet: SheetData, name: string) => SheetData;
    reorder: (sheet: SheetData, to: number) => void;
    remove: (sheet: SheetData) => SheetData;
    widest: (sheet: SheetData, meter: TextMeter) => Map<number, WideText[]>;
    wideTitles: (sheet: SheetData, meter: TextMeter) => number[];
    search: (sheet: SheetData, finder: TextFinder, inFormulas: boolean, within?: CellRange) => Found[];
    isAddend: (sheet: SheetData, r: number, c: number) => boolean;
    summarize: (sheet: SheetData, { rs, re, cs, ce }: CellRange) => Summary;
    lookOf: (sheet: SheetData) => SortLook;
    /** 最近做的那一步 */
    last: import("vue").ComputedRef<Step>;
    canUndo: import("vue").ComputedRef<boolean>;
    canRedo: import("vue").ComputedRef<boolean>;
};
/**
 * v-model 的資料 → 儲存格。
 *
 * 鍵是欄名（A、B、AA）。大寫一到兩個字母的一定算；其他的（a、abc）在畫面上看得到的 `cols` 欄以內才算。
 * 混著別的鍵（lot、qty）時多半是還沒轉換的資料，ID、SN 也不當成第 238 欄、第 508 欄。
 */
export declare function cellsFrom(data: readonly Record<string, any>[], cols: number): {
    cells: Cells;
    rows: number;
    cols: number;
    strange: string[];
};
export {};
