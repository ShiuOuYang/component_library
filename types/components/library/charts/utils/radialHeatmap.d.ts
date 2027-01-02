export type RadialAggregate = 'sum' | 'mean' | 'count' | 'max';
export interface RadialCell {
    ring: string;
    sector: string;
    /** 圈、扇區的索引 */
    ri: number;
    si: number;
    /** 彙總值；沒有資料時為 null */
    value: number | null;
    /** 落在這格的列數 */
    count: number;
    /** 其中有數值的列數（計算筆數時同 count） */
    n: number;
    rows: Record<string, any>[];
}
export interface RadialHeatmapResult {
    rings: string[];
    sectors: string[];
    /** 依 ri、si 排列：cells[ri * sectors.length + si] */
    cells: RadialCell[];
    /** 每圈、每扇區用同一種方式彙總：加總與筆數是合計，平均是全部資料的平均，最大是最大值；沒有值時為 0 */
    ringTotals: number[];
    sectorTotals: number[];
    /** 全部資料的彙總 */
    total: number;
    aggregate: RadialAggregate;
    /** 有值的格的最小、最大值；沒有值時 [0, 1] */
    domain: [number, number];
}
export interface RadialOptions {
    ringField: string;
    sectorField: string;
    /** 數值欄位；aggregate 為 count 時可不給 */
    valueField?: string;
    aggregate?: RadialAggregate;
    /** 圈的順序（內到外）；沒列到的依出現順序接在後面 */
    rings?: readonly string[];
    /** 扇區順序（從 12 點方向順時針）；沒列到的依出現順序接在後面 */
    sectors?: readonly string[];
}
/** 把幾格合成一個數字：加總與筆數相加、平均依筆數加權、最大取最大值；都沒有值時為 null */
export declare function combineCells(cells: readonly RadialCell[], aggregate: RadialAggregate): number | null;
export declare function radialHeatmap(data: readonly Record<string, any>[], opts: RadialOptions): RadialHeatmapResult;
/** 值最大的格；全部沒有值時為 null */
export declare function peakCell(r: RadialHeatmapResult): RadialCell | null;
/** 某扇區佔全部的比例（總和為 0 時為 0） */
export declare function sectorShare(r: RadialHeatmapResult, si: number): number;
export interface RadialSpanSummary {
    /** 範圍內的扇區索引（順時針） */
    sectors: number[];
    /** 範圍內、範圍外的彙總值；沒有資料時為 null */
    value: number | null;
    rest: number | null;
    /** 佔全部的比例；平均與最大沒有這個意義，為 null */
    share: number | null;
    /** 平均分布時應佔的比例 */
    expected: number;
    /** 範圍內各圈的彙總值，由大到小；沒有資料的圈不列 */
    rings: {
        ring: string;
        value: number;
    }[];
}
/** 從扇區 from 順時針到 to（含頭尾，可跨過 12 點方向，例如 22 時～5 時）的彙總；索引不合理時為 null */
export declare function radialSpan(r: RadialHeatmapResult, from: number, to: number): RadialSpanSummary | null;
