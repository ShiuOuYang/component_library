/**
 * 事件時間軸（event drops）的計算
 * - 每筆事件是一個時間點（警報、停機、換線、客訴），依來源分列
 * - 上方的密度條把事件依時間分箱計數，找出最密集的時段
 * - 時間可以是 Date、毫秒數或可解析的字串
 */
export interface EventItem {
    /** 原始資料列索引 */
    index: number;
    /** 毫秒 */
    time: number;
    source: string;
    type: string;
    label: string;
    datum: Record<string, any>;
}
export interface EventOptions {
    timeField: string;
    sourceField: string;
    typeField?: string;
    labelField?: string;
}
export interface EventBucket {
    t0: number;
    t1: number;
    count: number;
}
/** 時間換成毫秒；無法解析時為 NaN */
export declare function toTime(v: unknown): number;
/** 整理事件並依時間排序（同時間依原始順序）；時間無法解析的列略過 */
export declare function eventItems(data: readonly Record<string, any>[], o: EventOptions): EventItem[];
/** 來源或類型的順序：先照指定順序，沒列到的依出現順序接在後面 */
export declare function orderedKeys(items: readonly EventItem[], key: 'source' | 'type', order?: readonly string[]): string[];
/** 第一個時間 ≥ t 的位置（items 已依時間排序） */
export declare function lowerBound(items: readonly EventItem[], t: number): number;
/** 落在 [t0, t1]（含兩端）的事件 */
export declare function eventsInRange(items: readonly EventItem[], range: readonly [number, number] | null): EventItem[];
/** 時間範圍等分成 count 箱計數；最後一箱含右端 */
export declare function eventBuckets(items: readonly EventItem[], domain: readonly [number, number], count: number): EventBucket[];
/** 最多事件的一箱；一樣多時取最早的；全部為 0 時為 null */
export declare function busiestBucket(buckets: readonly EventBucket[]): EventBucket | null;
/** 最接近 t 的事件（距離超過 maxDist 時為 null；items 已依時間排序） */
export declare function nearestEvent(items: readonly EventItem[], t: number, maxDist?: number): EventItem | null;
/** 資料的時間範圍；只有一個時間點時前後各放 30 分鐘 */
export declare function eventDomain(items: readonly EventItem[]): [number, number] | null;
export interface EventBurst {
    source: string;
    /** 第一筆與最後一筆的時間（毫秒） */
    t0: number;
    t1: number;
    items: EventItem[];
}
/**
 * 連續密集的事件：同一來源在 windowMs 內發生 minCount 筆以上
 * @description 互相重疊的窗併成一段，所以一段可以比 windowMs 長；依開始時間排序
 */
export declare function eventBursts(items: readonly EventItem[], windowMs: number, minCount: number): EventBurst[];
export interface EventNeighbors {
    /** 前 windowMs 內的其他事件（依時間） */
    before: EventItem[];
    after: EventItem[];
    /** 其他來源最近的前一筆（在 windowMs 內）；找可能的起因用 */
    previousOther: EventItem | null;
}
/** 某筆事件前後 windowMs 內還發生了什麼；同一時間的算在之後 */
export declare function eventsAround(items: readonly EventItem[], item: EventItem, windowMs: number): EventNeighbors;
export interface EventRate {
    /** 每小時筆數 */
    inside: number;
    outside: number;
}
/** 範圍內與其他時間的發生頻率；範圍涵蓋全部或時間長度為 0 時為 null */
export declare function eventRate(items: readonly EventItem[], range: readonly [number, number]): EventRate | null;
