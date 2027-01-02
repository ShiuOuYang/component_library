import { type EventItem } from './utils/eventDrop';
/**
 * EventDropChart —— 事件時間軸
 *
 * 每一列是一個來源（機台、產線、站點），每個點是一筆事件（警報、停機、換線）。上方的密度條是全部時間的事件數，
 * 最密集的一段用警示色標出；在密度條或主圖上拖曳框選就放大到那段時間，點密度條的一根放大到那一段。
 * `burst` 圈出同一來源短時間內連續發生的事件（‹ › 或 n / p 逐段放大）；`related-minutes` 讓選取一筆後看到前後還發生了什麼；
 * `show-rate` 在放大時比較這段與其他時間的發生頻率；`sortable` 可以把事件最多的來源排到最上面。
 * 適合找「警報是不是集中在某個時段、某幾台機台」，以及事件之間的先後關係。
 */
export interface EventDropTooltip {
    item: EventItem;
    /** 與同一來源上一筆事件的間隔（毫秒）；第一筆為 null */
    gapBefore: number | null;
}
export interface EventBurstRule {
    /** 幾筆以上 */
    count: number;
    /** 幾分鐘內 */
    minutes: number;
}
export type EventDropSort = 'default' | 'count';
export interface EventDropChartProps {
    /** 每列一筆事件，例如 { time: '2026-03-02T08:15', machine: 'M3', type: '過溫' } */
    data: Record<string, any>[];
    timeField?: string;
    /** 分列的欄位 */
    sourceField?: string;
    /** 上色的欄位（空字串時全部同色） */
    typeField?: string;
    labelField?: string;
    /** 列的順序；沒列到的依出現順序接在後面 */
    sources?: string[];
    /** 類型的順序（決定顏色） */
    types?: string[];
    /** 顯示的時間範圍（毫秒，v-model:range）；null 為全部 */
    range?: [number, number] | null;
    /** 選取的事件（資料列索引，v-model:selected） */
    selected?: number | null;
    /** 密度條的箱數 */
    bins?: number;
    /** 同一來源在幾分鐘內發生幾筆以上算連續密集，例如 { count: 3, minutes: 30 }；null 不標 */
    burst?: EventBurstRule | null;
    /** 選取一筆後，標出前後幾分鐘內的其他事件；0 不標 */
    relatedMinutes?: number;
    /** 放大到一段時間時，比較這段與其他時間的發生頻率 */
    showRate?: boolean;
    /** 顯示列順序的切換 */
    sortable?: boolean;
    /** 列的順序：預設或依範圍內的筆數（v-model:sort） */
    sort?: EventDropSort;
    colors?: string[] | null;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    /** 自訂時間顯示（提示、圖下方的統計） */
    timeFormat?: ((time: Date) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setSort(v: EventDropSort): void;
/** 放大到下一段（1）或上一段（−1）連續密集的事件；到底後從另一端繼續 */
declare function jumpBurst(dir: 1 | -1): void;
declare var __VLS_1: {
    tooltipData: EventDropTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<EventDropChartProps, {
    /** 依時間排序的全部事件 */
    items: () => EventItem[];
    /** 目前範圍內、顯示中類型的事件 */
    visible: () => EventItem[];
    /** 密度條的分箱 */
    buckets: () => import("./index.js").EventBucket[];
    /** 連續密集的各段 */
    bursts: () => import("./index.js").EventBurst[];
    /** 放大到下一段（1）或上一段（−1）連續密集的事件 */
    jumpBurst: typeof jumpBurst;
    /** 選取事件前後 relatedMinutes 內的其他事件 */
    related: () => import("./index.js").EventNeighbors | null;
    /** 目前範圍與其他時間每小時的筆數（需要 showRate） */
    rate: () => import("./index.js").EventRate | null;
    /** 切換列的順序 */
    setSort: typeof setSort;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (index: number | null) => any;
    "update:range": (range: [number, number] | null) => any;
    "event-click": (item: EventItem) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:sort": (sort: EventDropSort) => any;
    "event-hover": (item: EventItem | null) => any;
    "type-toggle": (type: string, visible: boolean) => any;
}, string, import("vue").PublicProps, Readonly<EventDropChartProps> & Readonly<{
    "onUpdate:selected"?: ((index: number | null) => any) | undefined;
    "onUpdate:range"?: ((range: [number, number] | null) => any) | undefined;
    "onEvent-click"?: ((item: EventItem) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:sort"?: ((sort: EventDropSort) => any) | undefined;
    "onEvent-hover"?: ((item: EventItem | null) => any) | undefined;
    "onType-toggle"?: ((type: string, visible: boolean) => any) | undefined;
}>, {
    title: string;
    sort: EventDropSort;
    selected: number | null;
    sortable: boolean;
    width: number;
    range: [number, number] | null;
    emptyText: string;
    timeFormat: ((time: Date) => string) | null;
    sources: string[];
    types: string[];
    autoResize: boolean;
    debounceDelay: number;
    labelField: string;
    enableTooltip: boolean;
    bins: number;
    colors: string[] | null;
    timeField: string;
    sourceField: string;
    typeField: string;
    burst: EventBurstRule | null;
    relatedMinutes: number;
    showRate: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
