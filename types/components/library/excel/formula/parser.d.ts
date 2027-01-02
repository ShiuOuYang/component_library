/**
 * 公式解析器：字串 → 語法樹（AST）
 *
 * ⚠️ 原本的引擎是「用正規式把函式與參照換成數字字串，再算四則運算」。
 *    這個模型本身擋住了很多事：
 *      - 沒有字串：=IF(A1>0,"達標","未達") 算不出來，畫面顯示公式原文
 *      - 沒有 & 串接、沒有錯誤值（除以零顯示公式原文，不是 #DIV/0!）
 *      - 函式只能是固定的 6 個，因為「找到函式」靠的是一條寫死名稱的正規式
 *      - 範圍在運算式裡被默默換成總和：=A1:A3*2 算成「總和 × 2」
 *    改成先切 token、再依 Excel 的運算子優先序建成語法樹，
 *    求值（evaluator.ts）與函式（functions.ts）都建立在這棵樹上。
 *
 * 安全：只認得 Excel 公式的語法。任何其他東西（JavaScript 的 . [] ` ; 等）
 *       都是語法錯誤，不會被執行。
 *
 * Excel 的運算子優先序（高 → 低），與一般程式語言不同的地方標 ★：
 *   :            範圍（在 token 階段就合成一個範圍參照）
 *   - +          一元負號 ★ 比 ^ 還高，所以 -2^2 = 4
 *   %            百分比（後置）★ 不是餘數：50% = 0.5
 *   ^            次方 ★ 左結合：2^3^2 = 64
 *   * /
 *   + -
 *   &            字串串接
 *   = <> < > <= >=
 */
export type ErrorCode = '#NULL!' | '#DIV/0!' | '#VALUE!' | '#REF!' | '#NAME?' | '#NUM!' | '#N/A';
export declare const ERROR_CODES: readonly ErrorCode[];
/** 範圍的一端；整欄（A:A）的列、整列（1:1）的欄是 null */
export interface RefEnd {
    r: number | null;
    c: number | null;
}
/** 在公式的第幾個字到第幾個字之前：改寫公式時只換掉那一段，其他的照打的（見 forExcel.ts） */
export interface Span {
    from: number;
    to: number;
}
export type Node = {
    type: 'number';
    value: number;
} | ({
    type: 'string';
    value: string;
} & Span) | {
    type: 'boolean';
    value: boolean;
} | {
    type: 'error';
    code: ErrorCode;
} | ({
    type: 'ref';
    sheet: string | null;
    start: RefEnd;
    end: RefEnd | null;
} & Span) | {
    type: 'name';
    name: string;
} | ({
    type: 'call';
    name: string;
    args: Node[];
} & Span) | {
    type: 'missing';
} | {
    type: 'unary';
    op: '-' | '+';
    operand: Node;
} | {
    type: 'percent';
    operand: Node;
} | {
    type: 'binary';
    op: BinaryOp;
    left: Node;
    right: Node;
};
export type BinaryOp = '+' | '-' | '*' | '/' | '^' | '&' | '=' | '<>' | '<' | '>' | '<=' | '>=';
export declare class FormulaSyntaxError extends Error {
}
type Token = Span & TokenBody;
type TokenBody = {
    type: 'number';
    value: number;
} | {
    type: 'string';
    value: string;
} | {
    type: 'error';
    code: ErrorCode;
} | {
    type: 'ref';
    sheet: string | null;
    start: RefEnd;
    end: RefEnd | null;
} | {
    type: 'ident';
    name: string;
} | {
    type: 'op';
    value: string;
} | {
    type: '(' | ')' | ',';
};
export declare function tokenize(input: string): Token[];
/** 解析一條公式（不含前導 =）；語法錯誤丟出 FormulaSyntaxError */
export declare function parseFormula(formula: string): Node;
export {};
