/**
 * 試算表公式引擎
 *
 * 解析（parser.ts）→ 語法樹 → 這裡求值；函式在 functions.ts。
 * 值的型別與轉換規則在 value.ts。
 *
 * 純函式：吃工作表資料，不碰 DOM 也不碰 Vue，因此可以單獨測試。
 */
import { type CellPos } from './cellRef';
import { type Scalar } from './value';
/** 引擎需要的工作表最小形狀（以 "A1" 為鍵） */
export interface FormulaSheet {
    cells: Record<string, FormulaCell | undefined>;
}
export interface FormulaCell {
    readonly raw?: string | number;
    /** 套了日期格式的數字是日期 */
    readonly style?: {
        readonly numFmt?: string;
    };
    /** 照文字看，不認數字、公式：匯出的檔案裡存成文字的格子（見 stored.ts） */
    readonly text?: boolean;
}
/** 公式結果：數字、文字；布林是 'TRUE' / 'FALSE'，錯誤是 '#DIV/0!' 這類字串 */
export type FormulaValue = string | number;
/** 一格的結果 */
export interface CellResult {
    /** 手打的照打的（直接帶過來的也是：=A1，A1 是 2026/2/1）；算出來的日期是一個數字 */
    value: FormulaValue;
    /** 是數字的話，多少；文字、錯誤、TRUE 是 null */
    number: number | null;
    /** 數字要照什麼格式顯示：那一格指定的；沒有指定的，=TODAY()、=A1+7、2026/2/1 是日期，1,234 有千分位。沒有的是空的 */
    format: string;
}
/**
 * 算過的結果。工作表的內容沒變時一直用同一份，每一格公式只算一次；任何一格改了就換一份新的。
 */
export interface FormulaResults {
    /** 每一格公式的值，鍵是「工作表編號!A1」 */
    values: Map<string, Scalar>;
    /** 公式寫錯的格子（語法、引數個數） */
    broken: Set<string>;
    /** 每張工作表用到第幾列、第幾欄 */
    extents: Map<FormulaSheet, {
        rows: number;
        cols: number;
    }>;
    /** 範圍裡讀過的格子，[欄][列] */
    read: Map<FormulaSheet, Scalar[][]>;
}
export declare function createResults(): FormulaResults;
export interface EvaluateOptions {
    /** 跨工作表參照（Sheet2!A1）時依名稱找工作表；找不到是 #REF! */
    resolveSheet?: (name: string) => FormulaSheet | undefined;
    /** 算過的結果；沒給就只在這一次求值裡共用 */
    results?: FormulaResults;
    /** NOW、TODAY 是什麼時候；沒給是現在 */
    now?: Date;
    /** formulaResult 的公式在哪一格：ROW()、COLUMN() */
    at?: CellPos;
}
/** 不是公式的一格：照打的，連是多少一起 */
export declare const typedResult: (cell: FormulaCell | undefined) => CellResult;
/**
 * 求值一條公式（不含前導 `=`）。
 *
 * 語法錯誤時回傳 null —— 呼叫端據此顯示原始公式字串。
 * 其餘情況都有值：算不出來的是 Excel 的錯誤值（'#DIV/0!'、'#NAME?' …）。
 */
export declare function formulaResult(expr: string, sheet: FormulaSheet, options?: EvaluateOptions): CellResult | null;
/** 只要值的 `formulaResult` */
export declare const evaluateFormula: (expr: string, sheet: FormulaSheet, options?: EvaluateOptions) => FormulaValue | null;
/**
 * 工作表裡某一格公式的結果。
 * 公式寫錯（語法、引數個數）時回傳 null，跟 evaluateFormula 一樣。
 */
export declare function evaluateCell(sheet: FormulaSheet, r: number, c: number, options?: EvaluateOptions): CellResult | null;
/** 引擎支援的函式名稱（給自動完成與測試用） */
export declare const SUPPORTED_FUNCTIONS: string[];
