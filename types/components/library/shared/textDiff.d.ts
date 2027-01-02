/**
 * 文字比對（ChptTextDiff 使用，也可以單獨用）
 *
 * - diffSequence：Myers O((N+M)D) 差異演算法，先去掉前後相同的部分；差異太大時（超過 maxEdits）退回「整段刪除＋整段新增」
 * - diffText：逐行比對；相鄰的刪除＋新增配對成「修改」，再逐字比對標出行內差異
 *   （英數字以單字為單位、中文以字為單位；兩行差太多時不標行內差異，避免滿滿碎片）
 * - diffHunks：只顯示變更與前後幾行，其餘摺疊
 */
export type DiffOpType = 'equal' | 'insert' | 'delete';
export interface DiffOp {
    type: DiffOpType;
    /** 在 a 的索引（insert 時為 -1） */
    a: number;
    /** 在 b 的索引（delete 時為 -1） */
    b: number;
}
export interface TextDiffPart {
    text: string;
    changed: boolean;
}
export type TextDiffLineType = 'equal' | 'added' | 'removed' | 'changed';
export interface TextDiffLine {
    type: TextDiffLineType;
    /** 左邊（修改前）行號，1 起算 */
    leftNo: number | null;
    rightNo: number | null;
    left: string | null;
    right: string | null;
    /** 修改的行：行內差異 */
    leftParts?: TextDiffPart[];
    rightParts?: TextDiffPart[];
}
export interface TextDiffOptions {
    /** 比對時忽略空白的多寡與行首尾空白 */
    ignoreWhitespace?: boolean;
    ignoreCase?: boolean;
    /** 差異步數上限，超過就不再細算（預設 2000） */
    maxEdits?: number;
}
export interface TextDiffStats {
    added: number;
    removed: number;
    changed: number;
}
/** 兩段序列的差異（編輯腳本） */
export declare function diffSequence<T>(a: readonly T[], b: readonly T[], equals?: (x: T, y: T) => boolean, maxEdits?: number): DiffOp[];
/** 文字切成行（結尾的換行不算一行） */
export declare function splitLines(text: string): string[];
/** 行內比對的切詞：英數字一個單字、空白一段、其他（中文、標點）一個字 */
export declare function tokenize(line: string): string[];
/** 兩行的行內差異；相似度太低時回傳 null（整行標示即可） */
export declare function diffInline(left: string, right: string, options?: TextDiffOptions): {
    left: TextDiffPart[];
    right: TextDiffPart[];
} | null;
/** 逐行比對 */
export declare function diffText(left: string, right: string, options?: TextDiffOptions): TextDiffLine[];
export declare function diffStats(lines: readonly TextDiffLine[]): TextDiffStats;
export type TextDiffItem = {
    kind: 'line';
    index: number;
} | {
    kind: 'gap';
    from: number;
    to: number;
};
/**
 * 只保留變更與前後 context 行，其餘相同的行摺成 gap（from..to，含頭不含尾）
 * 只摺 2 行以上（摺 1 行還要多一列按鈕，沒有意義）
 */
export declare function diffHunks(lines: readonly TextDiffLine[], context?: number): TextDiffItem[];
/** 變更區塊的起始行索引（上一處 / 下一處變更用） */
export declare function changeStarts(lines: readonly TextDiffLine[]): number[];
