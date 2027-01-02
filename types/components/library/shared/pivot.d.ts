export type PivotAgg = 'sum' | 'avg' | 'count' | 'min' | 'max' | 'countDistinct';
export declare const PIVOT_AGGS: PivotAgg[];
export interface PivotField {
    key: string;
    label: string;
    /** dimension 可以拖到列 / 欄；measure 可以拖到值（count 任何欄位都可以） */
    kind?: 'dimension' | 'measure';
    /** 分組值的排序：自訂順序（例如班別 D、E、N） */
    order?: string[];
    /** 數值格式（值欄位） */
    format?: (v: number) => string;
}
export interface PivotValue {
    field: string;
    agg: PivotAgg;
}
export interface PivotConfig {
    rows: string[];
    cols: string[];
    values: PivotValue[];
}
export type PivotRecord = Record<string, any>;
/** 分組值的文字（null / undefined / 空字串顯示成「（空白）」由元件處理，這裡統一成 ''） */
export declare const groupKey: (v: unknown) => string;
export declare const joinKey: (parts: string[]) => string;
/** 分組值排序：自訂順序優先；數字依大小；其他依語系字串；空白排最後 */
export declare function compareGroup(a: string, b: string, order?: string[]): number;
export interface PivotRowNode {
    /** 這一列的分組值（從第一層到這一層） */
    path: string[];
    key: string;
    depth: number;
    /** 最後一層（沒有子列） */
    leaf: boolean;
    children: PivotRowNode[];
}
export interface PivotResult {
    /** 列的樹（不含總計） */
    rowTree: PivotRowNode[];
    /** 欄的組合（每一個都是完整的欄位值，依排序） */
    colKeys: string[][];
    /** 取值：rowPath 為 [] 時是總計列；colKey 為 null 時是總計欄 */
    value: (rowPath: string[], colKey: string[] | null, valueIndex: number) => number | null;
    /** 參與計算的筆數 */
    count: number;
}
/** 計算樞紐 */
export declare function computePivot(data: PivotRecord[], config: PivotConfig, fields?: PivotField[]): PivotResult;
/** 依目前展開狀態攤平成要畫的列；collapsed 是收起來的列 key */
export declare function visibleRows(tree: PivotRowNode[], collapsed: Set<string>): PivotRowNode[];
/** 把欄位從一個區移到另一個區（不改原物件）；同一個欄位不會同時在列與欄 */
export declare function moveField(config: PivotConfig, field: string, to: 'rows' | 'cols' | 'values' | 'none', index?: number, agg?: PivotAgg): PivotConfig;
/** 同一區裡往前 / 往後移一格 */
export declare function reorder<T>(list: T[], from: number, delta: number): T[];
