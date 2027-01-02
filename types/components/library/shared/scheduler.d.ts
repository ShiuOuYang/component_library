/**
 * 週 / 日行事曆（ChptScheduler）的計算：日期、重疊事件並排、吸附、移動與調整長度。
 * 時間一律以本地時間計算。
 */
export interface SchedEvent {
    id: string;
    title: string;
    /** 開始（epoch ms、ISO 字串或 Date） */
    start: number | string | Date;
    end: number | string | Date;
    /** 資源 id（日檢視依資源分欄時使用） */
    resource?: string;
    color?: string;
    /** 不能拖曳 / 調整 */
    locked?: boolean;
}
export interface SchedResource {
    id: string;
    name: string;
    color?: string;
}
export declare const DAY_MS = 86400000;
export declare const MIN_MS = 60000;
export declare function toMs(v: number | string | Date): number;
/** 當天 00:00（本地） */
export declare function startOfDay(t: number | Date): number;
/** 加幾天（處理日光節約：用日期加，不用毫秒加） */
export declare function addDays(t: number, n: number): number;
/** 某天所在那一週的 7 天（weekStartsOn：0 = 週日、1 = 週一） */
export declare function weekDays(t: number, weekStartsOn?: number): number[];
export declare const sameDay: (a: number, b: number) => boolean;
/** 吸附到 step 分鐘 */
export declare function snap(t: number, stepMin: number): number;
export interface PlacedEvent {
    event: SchedEvent;
    start: number;
    end: number;
    /** 在可見時段中的位置（0–1） */
    top: number;
    height: number;
    /** 並排的第幾欄 / 共幾欄 */
    col: number;
    cols: number;
    /** 開始或結束超出可見時段 */
    clippedStart: boolean;
    clippedEnd: boolean;
}
/**
 * 一欄（一天或一個資源）裡的事件排版：重疊的事件並排。
 * from / to：這一欄可見的起訖（例如當天 07:00–20:00）。
 */
export declare function layoutColumn(events: readonly SchedEvent[], from: number, to: number): PlacedEvent[];
/** 移動事件（保持長度） */
export declare function moveEvent(e: SchedEvent, start: number, resource?: string): SchedEvent;
/** 調整結束時間（至少 minMin 分鐘） */
export declare function resizeEvent(e: SchedEvent, end: number, minMin?: number): SchedEvent;
/** 兩個事件是否重疊（同資源時才算） */
export declare function overlaps(a: SchedEvent, b: SchedEvent): boolean;
/** 某個事件與其他事件的衝突 */
export declare function conflictsOf(e: SchedEvent, all: readonly SchedEvent[]): SchedEvent[];
