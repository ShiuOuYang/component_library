/**
 * floorLife — 暴露時間（floor life）計算
 *
 * 濕度敏感元件（MSL）、錫膏、膠水、乾膜開封後只能在空氣中放一段時間：
 * - open：拿出來（開封或從乾燥櫃取出），開始累計
 * - store：放回乾燥櫃 / 冰箱 / 密封，暫停累計
 * - reset：烘烤後（或換新的一罐），累計歸零並視為存放中
 * 累計的是「所有 open 到 store（或現在）之間的時間」加總。
 */
export type FloorLifeAction = 'open' | 'store' | 'reset';
export interface FloorLifeEvent {
    type: FloorLifeAction;
    /** epoch 毫秒 */
    at: number;
    /** 誰操作的 */
    by?: string;
}
export interface FloorLifeItem {
    /** 唯一編號（料盤號、罐號） */
    id: string;
    /** 顯示名稱（料號、品名） */
    label?: string;
    /** 允許暴露的時數；Infinity 為不限 */
    limitHours: number;
    /** MSL 等級（顯示用） */
    msl?: string;
    /** 儲位、產線 */
    location?: string;
    /** 事件（依時間排序；不用自己排，計算時會排） */
    events: FloorLifeEvent[];
}
/** J-STD-033 各 MSL 等級在 ≤30°C / 60%RH 下的 floor life（小時）；6 級使用前必須烘烤 */
export declare const MSL_FLOOR_LIFE: Readonly<Record<string, number>>;
export type FloorLifeStatus = 'ok' | 'warning' | 'expired';
export interface FloorLifeState {
    /** 目前是否暴露在空氣中 */
    open: boolean;
    /** 累計暴露（毫秒） */
    exposedMs: number;
    /** 剩下（毫秒；超過為負；不限為 Infinity） */
    remainingMs: number;
    /** 已用比例 0–1+（不限為 0） */
    ratio: number;
    status: FloorLifeStatus;
    /** 照現在這樣放著，什麼時候到期（只有 open 時有） */
    expiresAt: number | null;
    /** 最近一次開封時間（open 時） */
    openedAt: number | null;
}
/** 累計暴露時間與目前是否開封 */
export declare function exposure(events: readonly FloorLifeEvent[], now?: number): {
    exposedMs: number;
    open: boolean;
    openedAt: number | null;
};
/** 目前狀態；warnRatio 用掉多少比例後算快到期（預設 0.8） */
export declare function floorLifeState(item: Pick<FloorLifeItem, 'limitHours' | 'events'>, now?: number, warnRatio?: number): FloorLifeState;
/** 這個動作現在可不可以做（open 只能在存放中、store 只能在開封中；reset 隨時） */
export declare function canFloorLifeAction(item: Pick<FloorLifeItem, 'events'>, action: FloorLifeAction, now?: number): boolean;
/** 加一個事件（回傳新的 item，不改原本的） */
export declare function applyFloorLifeAction<T extends FloorLifeItem>(item: T, action: FloorLifeAction, at?: number, by?: string): T;
