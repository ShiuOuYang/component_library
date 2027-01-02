/**
 * 三元圖（ternary plot）計算
 *
 * 三個成分加起來是 100%（運轉 / 待機 / 停機、合金三元素、三種不良原因的佔比），
 * 每筆資料畫成等邊三角形裡的一點：越靠近某個頂點，該成分佔比越高。
 * 頂點 A 在上、B 在左下、C 在右下。
 */
export type TernaryAxis = 'a' | 'b' | 'c';
export interface TernaryShares {
    a: number;
    b: number;
    c: number;
}
export interface TernaryPoint extends TernaryShares {
    /** 原始資料位置 */
    index: number;
    key: string;
    label: string;
    group: string;
    /** 原始數值（未換算成比例） */
    raw: TernaryShares;
    total: number;
    datum: Record<string, any>;
}
export interface TernaryOptions {
    aField: string;
    bField: string;
    cField: string;
    labelField?: string;
    groupField?: string;
    keyField?: string;
    /** 隱藏的群組 */
    hidden?: readonly string[];
}
/** 換算成佔比；有負數、非數字或合計為 0 時回傳 null */
export declare function ternaryNormalize(a: number, b: number, c: number): TernaryShares | null;
/** 整理資料：無法換算的列略過；隱藏群組的點也略過 */
export declare function ternaryPoints(data: readonly Record<string, any>[], opts: TernaryOptions): TernaryPoint[];
/** 資料裡出現的群組（依出現順序） */
export declare function ternaryGroups(data: readonly Record<string, any>[], groupField: string | undefined): string[];
/**
 * 佔比換算成座標（邊長 side 的等邊三角形，左上角為原點）
 * A = (side/2, 0)、B = (0, h)、C = (side, h)
 */
export declare function ternaryXY(s: TernaryShares, side: number): {
    x: number;
    y: number;
};
/**
 * 某個成分固定為 v 的格線，兩端點的佔比
 * 端點順序：第一個端點就是刻度所在的那條邊
 * a 的刻度在左邊（c = 0）、b 在底邊（a = 0）、c 在右邊（b = 0）
 */
export declare function ternaryGridLine(axis: TernaryAxis, v: number): [TernaryShares, TernaryShares];
/** 通過某點、沿著該成分的格線走到刻度邊的端點 */
export declare function ternaryGuideEnd(p: TernaryShares, axis: TernaryAxis): TernaryShares;
/** 格線的值：0 與 1 之間、間距 step（不含 0 與 1） */
export declare function ternaryTicks(step: number): number[];
/**
 * 區域：某個成分 ≥ min 的小三角形（靠近該成分的頂點）
 * 例如「運轉 ≥ 85%」就是靠近 A 頂點的小三角形
 */
export declare function ternaryZone(axis: TernaryAxis, min: number): TernaryShares[];
/** 各群組的平均組成（各點佔比的平均）；沒有群組時算全部 */
export declare function ternaryMeans(points: readonly TernaryPoint[]): Array<TernaryShares & {
    group: string;
    count: number;
}>;
export type TernaryMove = 'up' | 'down' | 'left' | 'right' | 'first' | 'last';
/**
 * 鍵盤移動：方向鍵往該方向找最近的點（先找 45° 扇形內，偏離方向的距離加倍計分），找不到就留在原地
 * Home / End 跳到第一個 / 最後一個點
 */
export declare function ternaryStep(xy: ReadonlyArray<{
    x: number;
    y: number;
}>, from: number, move: TernaryMove): number;
/**
 * 兩個組成差多少（0～1）：要把多少比例從一種成分挪到另一種才會一樣
 * 例如 80/10/10 與 70/20/10 差 0.1
 */
export declare function ternaryDistance(p: TernaryShares, q: TernaryShares): number;
/** 依與目標的差距由近到遠（一樣時維持資料順序） */
export declare function ternaryNearest(points: readonly TernaryPoint[], target: TernaryShares): Array<{
    point: TernaryPoint;
    distance: number;
}>;
/** 各群組有幾點落在某個區域（該成分 ≥ min） */
export declare function ternaryZoneGroups(points: readonly TernaryPoint[], zone: {
    axis: TernaryAxis;
    min: number;
}): Array<{
    group: string;
    count: number;
    total: number;
}>;
export interface TernaryPath {
    group: string;
    /** 依資料順序 */
    points: TernaryPoint[];
    /** 最後一點 − 第一點 */
    diff: TernaryShares;
}
/** 各群組依資料順序連成的路徑（看組成怎麼變化）；只有一點的群組略過 */
export declare function ternaryPaths(points: readonly TernaryPoint[]): TernaryPath[];
