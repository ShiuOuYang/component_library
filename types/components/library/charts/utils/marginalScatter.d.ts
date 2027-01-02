/**
 * 邊際分布散佈圖的計算
 * - 點：取出 x、y 都是數字的列
 * - 最小平方迴歸線（相關係數用 correlation.ts 的 pearson）
 * - 邊際直方圖：等寬分箱，另算出落在選取範圍內的個數
 */
export interface MarginalPoint {
    /** 原始資料列索引 */
    index: number;
    x: number;
    y: number;
    label: string;
    group: string;
    datum: Record<string, any>;
}
export interface MarginalBin {
    x0: number;
    x1: number;
    /** 落在這一箱的點（索引） */
    indices: number[];
    count: number;
    /** 其中在選取範圍內的個數 */
    selected: number;
}
export interface BrushRange {
    x: [number, number];
    y: [number, number];
}
export interface PointOptions {
    xField: string;
    yField: string;
    labelField?: string;
    groupField?: string;
}
export declare function marginalPoints(data: readonly Record<string, any>[], opts: PointOptions): MarginalPoint[];
/** 最小平方迴歸 y = a + b·x；少於 2 點或 x 沒有變異時為 null */
export declare function marginalFit(points: readonly {
    x: number;
    y: number;
}[]): {
    slope: number;
    intercept: number;
} | null;
/** 點是否在選取範圍內（含邊界） */
export declare function inBrush(p: {
    x: number;
    y: number;
}, b: BrushRange | null): boolean;
/**
 * 等寬分箱：thresholds 為內部切點（由 d3 nice 刻度產生），最後一箱含右端點
 * selectedSet：選取範圍內的點索引
 */
export declare function marginalBins(points: readonly MarginalPoint[], axis: 'x' | 'y', edges: readonly number[], selectedSet?: ReadonlySet<number>): MarginalBin[];
export interface MarginalLimits {
    /** 各軸的 [下限, 上限]；null 表示沒有那一側 */
    x?: readonly [number | null, number | null] | null;
    y?: readonly [number | null, number | null] | null;
}
/** 點在哪一軸超出規格（剛好等於界限不算超出） */
export declare function marginalOut(p: {
    x: number;
    y: number;
}, limits: MarginalLimits | null | undefined): {
    x: boolean;
    y: boolean;
};
export interface MarginalGroupStat {
    group: string;
    n: number;
    /** 相關係數；點太少或沒有變異時為 null */
    r: number | null;
    fit: {
        slope: number;
        intercept: number;
    } | null;
    /** 這一組 x 的範圍（迴歸線只畫到這裡，不外推） */
    x: [number, number];
}
/** 每組自己的相關與迴歸，依出現順序；沒有組名的點不算 */
export declare function marginalGroupStats(points: readonly MarginalPoint[]): MarginalGroupStat[];
export interface MarginalBrushComparison {
    n: number;
    rest: number;
    /** 框內平均 − 框外平均 */
    dx: number;
    dy: number;
    /** 框內、框外超出規格的比例（0～1）；沒有規格時為 null */
    outInside: number | null;
    outRest: number | null;
}
/** 框內與框外比較；任一邊沒有點時為 null */
export declare function compareBrush(points: readonly MarginalPoint[], brush: BrushRange | null, limits?: MarginalLimits | null): MarginalBrushComparison | null;
