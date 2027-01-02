export type ContourModelKind = 'quadratic' | 'interaction' | 'linear';
export interface ContourPoint {
    x: number;
    y: number;
    z: number;
}
export interface ContourModel {
    kind: ContourModelKind;
    /** 編碼單位下的係數：[b0, b1, b2, b11, b22, b12]（模型沒有的項為 0） */
    coded: [number, number, number, number, number, number];
    /** 原始單位的預測 */
    predict: (x: number, y: number) => number;
    n: number;
    r2: number;
    /** 調整後 R²（自由度不足時為 NaN） */
    adjR2: number;
    /** 殘差標準差（自由度不足時為 NaN） */
    rmse: number;
    /** 編碼用的中心與半寬（x 編碼 = (x − cx) / hx） */
    center: [number, number];
    half: [number, number];
}
export type StationaryKind = 'maximum' | 'minimum' | 'saddle' | 'none';
/** 解 Ax = b（部分選主元高斯消去）；奇異時回傳 null */
export declare function solveLinear(A: number[][], b: number[]): number[] | null;
/** 擬合；有效點不足 3 個、或兩個因子其中一個沒有變化時回傳 null */
export declare function fitResponseSurface(points: ContourPoint[], prefer?: ContourModelKind): ContourModel | null;
/** 駐點（原始單位）與型態；沒有二次項或矩陣奇異時為 none */
export declare function stationaryPoint(model: ContourModel): {
    kind: StationaryKind;
    x: number;
    y: number;
    z: number;
};
export type ContourGoal = 'max' | 'min' | 'target';
export interface ContourGrid {
    nx: number;
    ny: number;
    /** 列優先：values[j * nx + i] 是 (xs[i], ys[j]) 的預測值 */
    values: number[];
    xs: number[];
    ys: number[];
    min: number;
    max: number;
}
/** 在 [x0, x1] × [y0, y1] 上取 nx × ny 個格點的預測值 */
export declare function predictGrid(model: ContourModel, xDomain: [number, number], yDomain: [number, number], nx?: number, ny?: number): ContourGrid;
/** 範圍內的最佳點（格點搜尋後在最佳格點附近再細搜一次） */
export declare function findOptimum(model: ContourModel, xDomain: [number, number], yDomain: [number, number], goal?: ContourGoal, target?: number): {
    x: number;
    y: number;
    z: number;
};
/** 釘選點的預測值 */
export interface ContourPinRow {
    x: number;
    y: number;
    /** 預測值 */
    z: number;
    /** 是否在規格內；沒有規格時為 null */
    inSpec: boolean | null;
}
/** 算出各釘選點的預測值與是否在規格內 */
export declare function evaluateContourPins(model: {
    predict: (x: number, y: number) => number;
}, pins: readonly {
    x: number;
    y: number;
}[], spec?: {
    lower?: number | null;
    upper?: number | null;
} | null): ContourPinRow[];
