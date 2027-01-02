export interface MVCell {
    key: string;
    /** 由外到內的水準 */
    path: string[];
    values: number[];
    n: number;
    mean: number;
    min: number;
    max: number;
}
export interface MVPosition {
    panel: string | null;
    level: string;
    cell: MVCell;
    /** 最內層各水準（依水準順序；沒有資料的水準不會出現） */
    inner: MVCell[];
}
export interface MVPanel {
    level: string | null;
    cell: MVCell;
    positions: MVPosition[];
}
export interface MVSource {
    /** 因子名稱，或 'within'（同一格內的重複量測） */
    source: string;
    ss: number;
    /** 占總平方和的百分比 */
    pct: number;
}
export interface MultiVariData {
    factors: string[];
    panels: MVPanel[];
    /** 最內層的所有水準（L ≥ 2 時） */
    innerLevels: string[];
    all: MVCell;
    sources: MVSource[];
    /** 平方和最大的來源 */
    dominant: string | null;
}
export interface MultiVariOptions {
    value: string;
    /** 因子欄位，由外到內，1～3 個 */
    factors: string[];
    /** 水準排序：出現順序或自然排序（1、2、10） */
    levelOrder?: 'appearance' | 'natural';
}
export declare function buildMultiVari(rows: readonly Record<string, any>[], o: MultiVariOptions): MultiVariData;
/** 位置的扁平清單（鍵盤與資料表順序） */
export declare function multiVariPositions(data: MultiVariData): MVPosition[];
/** 位置的識別字串：由外到內的水準以 / 串接（與 data-pos 相同） */
export declare function multiVariPositionId(p: MVPosition): string;
export interface MultiVariInnerDiff {
    level: string;
    /** 該水準在 a 位置的平均（沒有資料為 null） */
    a: number | null;
    b: number | null;
    /** b − a；任一邊沒有資料為 null */
    diff: number | null;
}
export interface MultiVariComparison {
    /** 先選的位置（水準以 / 串接） */
    a: string;
    /** 後選的位置；差 = b − a */
    b: string;
    meanDiff: number;
    rangeA: number;
    rangeB: number;
    nA: number;
    nB: number;
    /** 最內層各水準的平均差（依 a、b 出現順序合併） */
    inner: MultiVariInnerDiff[];
}
/** 比較兩個位置：平均差、全距與最內層各水準的平均差 */
export declare function compareMultiVariPositions(a: MVPosition, b: MVPosition): MultiVariComparison;
/** 全距最大的位置（至少兩筆量測；沒有則為 null） */
export declare function widestMultiVariPosition(positions: readonly MVPosition[]): MVPosition | null;
