export type AbcClass = 'A' | 'B' | 'C';
export type XyzClass = 'X' | 'Y' | 'Z';
export declare const ABC_CLASSES: AbcClass[];
export declare const XYZ_CLASSES: XyzClass[];
export interface AbcXyzItem {
    id: string;
    name?: string;
    /** 各期需求量 */
    demand: number[];
    /** 單價；金額 = 需求總量 × 單價 */
    unitCost?: number;
    /** 直接指定金額（給了就不用 demand × unitCost） */
    value?: number;
}
export interface AbcXyzThresholds {
    /** ABC 的累計占比門檻 [A, B]，預設 [0.8, 0.95] */
    abc: [number, number];
    /** XYZ 的 CV 門檻 [X, Y]，預設 [0.5, 1] */
    xyz: [number, number];
}
export declare const DEFAULT_ABC_XYZ_THRESHOLDS: AbcXyzThresholds;
export interface AbcXyzRow {
    id: string;
    name: string;
    value: number;
    /** 占總金額比例 */
    share: number;
    /** 含自己的累計占比 */
    cumShare: number;
    /** 依金額的排名（1 起算） */
    rank: number;
    /** 平均需求 */
    mean: number;
    /** 變異係數；沒有需求時為 Infinity */
    cv: number;
    abc: AbcClass;
    xyz: XyzClass;
}
export interface AbcXyzCell {
    abc: AbcClass;
    xyz: XyzClass;
    count: number;
    value: number;
    /** 占總金額比例 */
    share: number;
    ids: string[];
}
export interface AbcXyzResult {
    /** 依金額由大到小 */
    rows: AbcXyzRow[];
    /** 3 × 3 格，順序 AX、AY、AZ、BX…CZ */
    cells: AbcXyzCell[];
    total: number;
}
/** 依累計占比（不含自己）分 ABC */
export declare function abcClass(prevCumShare: number, thresholds?: [number, number]): AbcClass;
/** 依 CV 分 XYZ */
export declare function xyzClass(cv: number, thresholds?: [number, number]): XyzClass;
/** 平均與變異係數（母體標準差）；平均為 0 時 CV 為 Infinity */
export declare function demandCv(demand: number[]): {
    mean: number;
    cv: number;
};
export declare function itemValue(item: AbcXyzItem): number;
export declare function abcXyz(items: AbcXyzItem[], thresholds?: Partial<AbcXyzThresholds>): AbcXyzResult;
/** 名稱或料號包含關鍵字的項目（不分大小寫，維持金額由大到小）；空字串時回傳空陣列 */
export declare function searchAbcXyz(rows: readonly AbcXyzRow[], query: string): AbcXyzRow[];
export type AbcXyzSortKey = 'name' | 'value' | 'mean' | 'cv';
export interface AbcXyzSort {
    key: AbcXyzSortKey;
    dir: 'asc' | 'desc';
}
/** 排序明細（不改動原陣列）；CV 無法計算（沒有需求）的一律排最後 */
export declare function sortAbcXyzRows(rows: readonly AbcXyzRow[], sort: AbcXyzSort): AbcXyzRow[];
