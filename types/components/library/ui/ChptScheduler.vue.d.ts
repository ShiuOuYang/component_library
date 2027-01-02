import { type SchedEvent, type SchedResource } from '../shared/scheduler';
export type SchedulerView = 'week' | 'day';
export interface ChptSchedulerProps {
    /** 事件（v-model:events） */
    events?: SchedEvent[];
    /** 週 / 日（v-model:view） */
    view?: SchedulerView;
    /** 顯示哪一天（所在的週）；v-model:date；不給時為今天 */
    date?: number | string | Date | null;
    /** 日檢視依資源分欄 */
    resources?: SchedResource[];
    /** 可見時段（時） */
    dayStart?: number;
    dayEnd?: number;
    /** 拖曳吸附（分鐘） */
    snapMinutes?: number;
    /** 點一下空白處建立的預設長度（分鐘） */
    defaultDuration?: number;
    /** 一小時的高度（px） */
    hourHeight?: number;
    /** 時間格最大高度（超過可捲動） */
    height?: number | string;
    /** 每欄最小寬度（px；太窄時左右捲動） */
    minColumnWidth?: number;
    /** 一週從星期幾開始（0 = 日、1 = 一） */
    weekStartsOn?: 0 | 1;
    /** 一開始捲到幾點 */
    initialHour?: number;
    /** 「現在」；不給時用現在並每分鐘更新 */
    now?: number | Date | null;
    readonly?: boolean;
}
declare function goTo(t0: number): void;
declare function scrollToHour(h: number): void;
declare const __VLS_export: import("vue").DefineComponent<ChptSchedulerProps, {
    /** 捲到某個小時 */
    scrollToHour: typeof scrollToHour;
    /** 跳到某天（所在的週） */
    goTo: typeof goTo;
    /** 同一資源時間重疊的事件 id */
    conflicts: import("vue").ComputedRef<string[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (payload: {
        event: SchedEvent;
        previous: SchedEvent;
        kind: "move" | "resize";
    }) => any;
    select: (event: SchedEvent) => any;
    delete: (event: SchedEvent) => any;
    create: (slot: {
        start: number;
        end: number;
        resource?: string;
    }) => any;
    "update:events": (events: SchedEvent[]) => any;
    "update:view": (view: SchedulerView) => any;
    "update:date": (day: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptSchedulerProps> & Readonly<{
    onChange?: ((payload: {
        event: SchedEvent;
        previous: SchedEvent;
        kind: "move" | "resize";
    }) => any) | undefined;
    onSelect?: ((event: SchedEvent) => any) | undefined;
    onDelete?: ((event: SchedEvent) => any) | undefined;
    onCreate?: ((slot: {
        start: number;
        end: number;
        resource?: string;
    }) => any) | undefined;
    "onUpdate:events"?: ((events: SchedEvent[]) => any) | undefined;
    "onUpdate:view"?: ((view: SchedulerView) => any) | undefined;
    "onUpdate:date"?: ((day: number) => any) | undefined;
}>, {
    view: SchedulerView;
    date: number | string | Date | null;
    height: number | string;
    now: number | Date | null;
    readonly: boolean;
    events: SchedEvent[];
    resources: SchedResource[];
    dayStart: number;
    dayEnd: number;
    snapMinutes: number;
    defaultDuration: number;
    hourHeight: number;
    minColumnWidth: number;
    weekStartsOn: 0 | 1;
    initialHour: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
