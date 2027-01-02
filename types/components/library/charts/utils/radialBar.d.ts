/**
 * radialBar —— 環形長條圖（RadialBarChart）的計算
 *
 * 每個項目一圈，從起始角度沿圓周畫到「數值 / 最大值」的位置；可再標一個目標刻度。
 * 適合看板上「各線今日達成率」這種少量（3～8 項）、要一眼看完成度的情境。
 */
export interface RadialBarDatum {
    name: string;
    value: number | null | undefined;
    /** 目標值（畫成刻度、並決定狀態色） */
    target?: number | null;
    color?: string;
}
export type RadialBarStatus = 'good' | 'warning' | 'critical' | 'none';
export interface RadialBarItem {
    /** 在原始資料中的位置 */
    index: number;
    name: string;
    value: number;
    target: number | null;
    /** value / target（沒有目標時為 null） */
    ratio: number | null;
    status: RadialBarStatus;
    color?: string;
    /** 此刻應有的數值（target × pace）；只有給了 pace 且有目標時才有 */
    expected?: number;
    /** 照目前速度到結束時的數值（value / pace）；同上 */
    forecast?: number;
}
export interface RadialBarOptions {
    /** 達成率（value / target）低於這個值算 critical，介於這個值與 1 之間算 warning */
    warnRatio?: number;
    /** 排序：desc 由大到小（最大的在最外圈）、none 照資料順序 */
    sort?: 'desc' | 'none';
    /** 時間進度（0～1，例如班次過了 60% 給 0.6）；給了就改用「此刻應有的數值」判定狀態 */
    pace?: number | null;
}
/** 時間進度整理成 0～1（不含 0）；沒給、不是數字或還沒開始時為 null（照原本的目標判定） */
export declare function radialPace(pace: number | null | undefined): number | null;
/** 達成狀態：沒有目標時為 none */
export declare function radialStatus(value: number, target: number | null, warnRatio?: number): RadialBarStatus;
/** 整理資料：略過非數值；負值當 0 */
export declare function radialItems(data: readonly RadialBarDatum[], o?: RadialBarOptions): RadialBarItem[];
/** 刻度最大值：指定時用指定；否則取數值與目標的最大值（全部 ≤ 100 且有百分比語意時呼叫端可傳 100） */
export declare function radialMax(items: readonly RadialBarItem[], max?: number | null): number;
export interface RingGeometry {
    inner: number;
    outer: number;
}
/**
 * 每一圈的內外半徑：第 0 項在最外圈
 * @param radius 外半徑
 * @param innerRatio 最內圈的內半徑佔外半徑的比例（中央留給總結文字）
 * @param gap 圈與圈之間的間隔（px）
 */
export declare function ringLayout(count: number, radius: number, innerRatio?: number, gap?: number): RingGeometry[];
/** 數值 → 角度（弧度，0 在 12 點鐘、順時針為正） */
export declare function valueAngle(value: number, max: number, start: number, sweep: number): number;
/** 達成摘要：有目標的項目中達標幾個、平均達成率 */
export declare function radialSummary(items: readonly RadialBarItem[]): {
    withTarget: number;
    met: number;
    meanRatio: number | null;
};
