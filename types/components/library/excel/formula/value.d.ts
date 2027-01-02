/**
 * 公式求值時的值與 Excel 的型別轉換規則。
 *
 * 公式內部的值有五種：數字、文字、布林、空白、錯誤，外加「範圍」（還沒展開的一塊儲存格）。
 * 每個運算子與函式該怎麼轉換型別都照 Excel：
 *   - "3"+1 = 4（數字文字在運算中轉成數字），"abc"+1 = #VALUE!
 *   - TRUE+1 = 2；空白在數字運算中是 0、在文字運算中是 ""
 *   - 錯誤會一路往外傳：#DIV/0! + 1 仍是 #DIV/0!
 */
import type { ErrorCode } from './parser';
export declare class FormulaError {
    readonly code: ErrorCode;
    constructor(code: ErrorCode);
}
/** 一格最多幾個字（Excel 的上限） */
export declare const MAX_TEXT = 32767;
/** 空白儲存格（與 "" 不同：=A1 在 A1 空白時是 0，=A1&"" 是 ""） */
export declare const BLANK: unique symbol;
export type Blank = typeof BLANK;
/**
 * 有自己樣子的數字：手打的 2026/2/1、1,234、00123，和公式算出來的日期、時間。
 *
 * 拿去算、拿去比的是 `n`；沒有指定格式的格子照 `format` 顯示；接成文字（&、LEFT）照打的。
 */
export declare class Looked {
    readonly n: number;
    readonly format: string;
    /** 手打的內容；公式算出來的沒有 */
    readonly typed?: string | undefined;
    /** 是哪一天、幾點或多久；其他的是 null */
    readonly kind: 'day' | 'time' | null;
    /** 前面補 0 的編號（00123），照打的；不是的是 null */
    readonly code: string | null;
    constructor(n: number, format: string, 
    /** 手打的內容；公式算出來的沒有 */
    typed?: string | undefined);
}
export type Scalar = number | string | boolean | Blank | FormulaError | Looked;
/** 一塊儲存格；values 依列展開（rows × cols） */
export interface RangeValue {
    kind: 'range';
    rows: number;
    cols: number;
    /** 第 i 列、第 j 欄（皆從 0 起算）的值 */
    at: (i: number, j: number) => Scalar;
}
export type Value = Scalar | RangeValue;
export declare const err: (code: ErrorCode) => FormulaError;
export declare function isError(v: unknown): v is FormulaError;
export declare function isRange(v: Value): v is RangeValue;
/** 陣列包成範圍（INDEX、XLOOKUP 回傳一整欄時用） */
export declare function rangeOf(rows: number, cols: number, at: (i: number, j: number) => Scalar): RangeValue;
/** 依列展開範圍內的所有值 */
export declare function rangeItems(v: RangeValue): Generator<Scalar>;
/**
 * 範圍用在需要單一值的地方：1×1 取那一格，其他是 #VALUE!
 * （舊版 Excel 的行為；新版會「溢出」到鄰格，這個編輯器沒有溢出）
 */
export declare function toScalar(v: Value): Scalar;
/** 是數字的話，多少；文字、布林、空白、錯誤是 null */
export declare function numberIn(v: Scalar): number | null;
/** 轉成數字；轉不了回傳錯誤 */
export declare function toNumber(v: Scalar): number | FormulaError;
/**
 * 數字轉成文字時的樣子（Excel「通用」格式）：最多 15 位有效數字。
 * 0.1+0.2 在 JavaScript 是 0.30000000000000004，Excel 顯示 0.3。
 */
export declare function cleanNumber(n: number): number;
export declare function toText(v: Scalar): string | FormulaError;
export declare function toBoolean(v: Scalar): boolean | FormulaError;
/** 可以比大小的：不是錯誤值 */
export type Comparable = Exclude<Scalar, FormulaError>;
/** 同一種的比大小（文字不分大小寫）：負數 / 0 / 正數。數字跟文字這種不能比的是 null */
export declare function compareAlike(a: Comparable, b: Comparable): number | null;
/** Excel 的比較（=、<、> …）：不同種的不轉換，依「數字 < 文字 < 布林」（所以 "10">9 是 TRUE） */
export declare const compareValues: (a: Comparable, b: Comparable) => number;
/**
 * 儲存格裡存的原始輸入 → 值。
 * 編輯器把使用者輸入存成字串，"42"、"1,234"、"2026/2/1" 要當數字、"TRUE" 要當布林、"#N/A" 要當錯誤值，
 * 與 Excel 輸入時的判斷相同。
 *
 * 🔧 原本只認得 42 這種：交期 2026/2/1 是文字，文字都比數字大，=IF(A1<TODAY(),"逾期","") 永遠不會是逾期
 */
export declare function literalValue(raw: string | number | undefined): Scalar;
