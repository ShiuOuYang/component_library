/**
 * ChptTimeline（CHPT 主題） - 時間軸
 *
 * 用途：依時間排列的事件 —— 工單流程紀錄、設備異常歷程、審核軌跡。
 * 與 ChptSteps 的分工：Steps 是「接下來要做的步驟」（有目前位置），
 * Timeline 是「已經發生的事」（可以一直往下長）。
 *
 * 語意上是有序清單 <ol>；時間用 <time>，可帶機器可讀的 datetime。
 * 上百筆時捲到附近才畫，不用另外設定。
 */
type TimelineColor = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
export interface TimelineItem {
    key?: string | number;
    title?: string;
    content?: string;
    /** 顯示用的時間文字 */
    time?: string;
    /** 機器可讀的時間（ISO 8601），給 <time datetime> */
    datetime?: string;
    /** 節點顏色 */
    color?: TimelineColor;
    /** 空心節點 */
    hollow?: boolean;
    /** 以 Material Symbols 圖示取代圓點 */
    icon?: string;
    /** 進行中（旋轉的節點、虛線、淡色標題） */
    pending?: boolean;
    /** 目前所在的節點（aria-current） */
    current?: boolean;
}
interface ChptTimelineProps {
    items: TimelineItem[];
    /** 反轉順序（最新的在最上面） */
    reverse?: boolean;
}
type __VLS_Slots = {
    /** 節點 */
    dot?: (scope: {
        item: TimelineItem;
        index: number;
    }) => unknown;
    /** 內容 */
    content?: (scope: {
        item: TimelineItem;
        index: number;
    }) => unknown;
};
declare const __VLS_base: import("vue").DefineComponent<ChptTimelineProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptTimelineProps> & Readonly<{}>, {
    reverse: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
