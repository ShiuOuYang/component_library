export interface CyclePoint {
    /** 週期序（例如年份、第幾週） */
    order: string;
    value: number;
    datum: Record<string, any>;
}
export interface CyclePanel {
    index: number;
    /** 週期內的位置（例如月份） */
    key: string;
    points: CyclePoint[];
    mean: number | null;
    min: number | null;
    max: number | null;
    /** 最後一個點減第一個點；少於兩點時為 null */
    change: number | null;
}
export interface CycleOptions {
    /** 週期內位置欄位（月份、星期） */
    cycleField: string;
    /** 週期序欄位（年份、週次） */
    orderField: string;
    valueField: string;
    /** 週期內位置的順序；不給時依出現順序 */
    cycleOrder?: readonly string[];
    /** 週期序的順序；不給時依出現順序 */
    orders?: readonly string[];
}
/** 資料裡的週期序（依出現順序，或依 options.orders） */
export declare function cycleOrders(data: readonly Record<string, any>[], opts: CycleOptions): string[];
/** 分組：每個週期內位置一個面板，點依週期序排列；非數字的值略過 */
export declare function cyclePanels(data: readonly Record<string, any>[], opts: CycleOptions): CyclePanel[];
/** 數值軸範圍（含參考值）；全部相同時上下各留一點 */
export declare function cycleDomain(panels: readonly CyclePanel[], extra?: ReadonlyArray<number | null | undefined>): [number, number];
/** 平均最高、最低的面板 */
export declare function cycleExtremes(panels: readonly CyclePanel[]): {
    high: CyclePanel | null;
    low: CyclePanel | null;
};
export type CycleMove = 'prev' | 'next' | 'prevPanel' | 'nextPanel' | 'first' | 'last';
/**
 * 鍵盤移動
 * - prev / next（← →）：依序走過每個點，走到面板邊緣就進入相鄰面板
 * - prevPanel / nextPanel（↑ ↓）：跳到相鄰面板的同一個週期序（沒有就停最後一點）
 * - first / last：第一個 / 最後一個點
 * @returns { p, i }：面板位置與點位置
 */
export declare function cycleStep(panels: readonly CyclePanel[], p: number, i: number, move: CycleMove): {
    p: number;
    i: number;
};
export interface CycleTrend {
    key: string;
    /** 每一期平均增加多少（最小平方法） */
    slope: number;
    /** 第一期、最後一期（全部期別的頭尾）對應的趨勢值 */
    start: number;
    end: number;
}
/** 每組的直線趨勢；橫軸是期別的順序，缺的期不算；少於兩點的組略過 */
export declare function cycleTrends(panels: readonly CyclePanel[], orders: readonly string[]): CycleTrend[];
/**
 * 季節指數：該組平均 ÷ 各組平均的平均 × 100（100 是一般水準）
 * 平均不是正數時沒有意義，回傳 null；沒有資料的組也是 null
 */
export declare function cycleIndexes(panels: readonly CyclePanel[]): Array<number | null>;
export interface CycleDiff {
    key: string;
    from: number;
    to: number;
    diff: number;
}
export interface CycleComparison {
    /** 兩期都有值的組，照原本的順序 */
    items: CycleDiff[];
    /** 每組平均變化 */
    mean: number;
    up: number;
    down: number;
    /** 變化最大的組 */
    largest: CycleDiff;
}
/** 兩期之間各組的變化；沒有任何一組兩期都有值時為 null */
export declare function cycleCompare(panels: readonly CyclePanel[], from: string, to: string): CycleComparison | null;
