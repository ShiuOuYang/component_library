/**
 * 參數比對（ChptDiffViewer）：比對兩組巢狀參數（配方 A / B、機台設定修改前後、兩條線的參數）
 *
 *   - 巢狀物件、陣列攤平成路徑：`oven.zones[2].temp`
 *   - 每一個路徑的狀態：added（右邊才有）、removed（左邊才有）、changed、within（數值差在容許範圍內）、same
 *   - 數值容許差：全域 tolerance，或依路徑指定（`oven.zones[*].temp`、`oven.*`）
 *   - 再組回樹狀：每個群組記下底下各狀態的數量，摺疊時也看得出哪裡有變
 */
export type ParamValue = string | number | boolean | null | undefined | ParamValue[] | {
    [key: string]: ParamValue;
};
export type ParamObject = {
    [key: string]: ParamValue;
};
export type DiffStatus = 'added' | 'removed' | 'changed' | 'within' | 'same';
export declare const DIFF_STATUSES: DiffStatus[];
/** 葉節點的值（基本型別，或空物件 / 空陣列） */
export type LeafValue = string | number | boolean | null | Record<string, never> | never[];
/** 路徑接上一段：物件 key 用 `.`、陣列 index 用 `[i]`；key 含特殊字元時用 `["…"]` */
export declare const joinPath: (base: string, key: string | number) => string;
/** 攤平成「路徑 → 葉節點值」（保留順序：先左後右第一次出現的位置） */
export declare function flattenParams(value: ParamValue, base?: string, out?: Map<string, LeafValue>): Map<string, LeafValue>;
/** 容許差：全域數字，或依路徑（`*` 對任何一段；結尾 `.*` 也對底下所有路徑） */
export type ToleranceMap = Record<string, number>;
/** 依路徑找設定值（容許差、單位）：完全相符優先，其次是有萬用字元的（越長越優先） */
export declare function lookupPath<T>(path: string, map: Record<string, T> | undefined): T | undefined;
/** 某個路徑的容許差：依路徑的設定優先，否則用全域 tolerance */
export declare const toleranceFor: (path: string, tolerance: number | undefined, map: ToleranceMap | undefined) => number;
export interface DiffRow {
    path: string;
    left: LeafValue | undefined;
    right: LeafValue | undefined;
    status: DiffStatus;
    /** 兩邊都是數字時：右 − 左 */
    delta?: number;
    /** 兩邊都是數字且左邊不為 0 時：變化百分比 */
    pct?: number;
}
/** 逐一比對；回傳順序依左邊的順序，右邊才有的接在它前一個路徑之後 */
export declare function diffParams(left: ParamValue, right: ParamValue, opts?: {
    tolerance?: number;
    tolerances?: ToleranceMap;
}): DiffRow[];
export type DiffCounts = Record<DiffStatus, number>;
export declare function countDiff(rows: DiffRow[]): DiffCounts;
/** 路徑拆成段：`a.b[2]["x y"]` → ['a', 'b', '[2]', '["x y"]'] */
export declare function splitPath(path: string): string[];
export interface DiffTreeNode {
    /** 這個節點的完整路徑 */
    path: string;
    /** 顯示的名稱（最後一段） */
    key: string;
    depth: number;
    /** 葉節點才有 */
    row?: DiffRow;
    children: DiffTreeNode[];
    /** 底下（含自己）各狀態的數量 */
    counts: DiffCounts;
}
/** 組成樹狀 */
export declare function buildDiffTree(rows: DiffRow[]): DiffTreeNode[];
/** 一個節點底下有沒有「不一樣」（changed / added / removed；within 不算） */
export declare const hasChanges: (c: DiffCounts) => boolean;
/** 顯示用的值：字串加引號、null 顯示 null、空物件 / 陣列 {} / [] */
export declare function formatParam(v: LeafValue | undefined): string;
