import { type StateDef, type StateSummary } from './utils/stateTimeline';
/**
 * StateTimeline —— 機台狀態時間軸
 *
 * - 每台機台一列，用顏色畫出實際發生過的狀態（運轉、待機、故障、保養…）
 * - 紀錄可以只有開始時間：下一筆開始就是這一筆結束；最後一筆畫到「現在」
 * - 資料量大也不卡：每列依像素合併，一列最多畫「寬度」個矩形；
 *   一個像素裡有故障就畫故障（priority），短暫停機不會被運轉蓋掉
 * - 右側統計稼動率與停機（次數、時間），可依稼動率或停機時間排序，看哪台停最久
 * - Ctrl + 滾輪縮放、拖曳平移；統計跟著目前看到的範圍（summaryScope="view"）
 */
/** 段落事件的 payload */
export interface StateTimelineEvent {
    datum: Record<string, any>;
    row: string;
    rowLabel: string;
    state: string;
    stateLabel: string;
    start: Date;
    end: Date;
    /** 毫秒 */
    duration: number;
    /** 結束時間是推算的（下一筆的開始，或還在進行中） */
    openEnded: boolean;
}
/** 提示框的資料 */
export interface StateTimelineTooltip extends StateTimelineEvent {
    color: string;
    durationText: string;
    rangeText: string;
    position: {
        containerX: number;
        containerY: number;
    };
}
/** 列的設定：字串就是機台代號；物件可另給顯示文字 */
export type StateTimelineRowInput = string | number | {
    value: string | number;
    label?: string;
};
type Row = Record<string, any>;
type TimeInput = Date | number | string;
interface StateTimelineProps {
    width?: number;
    /** 只在 autoResize 時用來量容器；圖高依機台數決定（每列的高度 × 列數） */
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    margin?: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    data: Row[];
    rowField?: string;
    stateField?: string;
    startField?: string;
    /** 結束時間欄位；沒有（null）或某筆空白時，用同一台下一筆的開始時間 */
    endField?: string | null;
    /** 列的順序與顯示文字；沒列到的機台依出現順序接在後面 */
    rows?: StateTimelineRowInput[];
    /** 狀態的顏色與文字 */
    states?: StateDef[];
    /** 不在 states 裡的狀態用的顏色 */
    unknownStateColor?: string;
    /** 顯示的時間範圍；未指定時用資料的範圍 */
    timeDomain?: [TimeInput, TimeInput] | null;
    /** 每台最後一筆沒有結束時間時畫到哪裡；未指定時用 timeDomain 的結束，再沒有就用現在 */
    openEndTime?: TimeInput | null;
    /** 畫一條「現在」的線 */
    showNow?: boolean;
    /** 現在的時間（測試或重播用）；未指定時用 Date.now() */
    now?: TimeInput | null;
    /** 下層刻度的格式；未指定時依縮放程度自動決定 */
    timeFormat?: ((d: Date) => string) | null;
    showSummary?: boolean;
    /** 統計的範圍：目前看到的範圍（view）或全部資料（all） */
    summaryScope?: 'view' | 'all';
    /** 算「運轉」的狀態 */
    runStates?: string[];
    /** 算「停機」的狀態 */
    downStates?: string[];
    /** 不列入稼動率分母的狀態（例如計畫保養） */
    excludeStates?: string[];
    /** 稼動率門檻 [尚可, 達標]：低於第一個為「偏低」 */
    utilizationThresholds?: [number, number];
    /** 列的排序：原順序、稼動率由低到高、停機時間由多到少 */
    sortRows?: 'none' | 'utilization' | 'downTime';
    rowHeight?: number;
    /** 左側機台名稱欄寬；未指定時依最長的名稱（最多圖寬的 25%） */
    labelWidth?: number | null;
    summaryWidth?: number;
    title?: string;
    showLegend?: boolean;
    emptyText?: string;
    enableTooltip?: boolean;
    enableZoom?: boolean;
    /** 滾輪縮放要按住的鍵（none 時直接滾就縮放，頁面會捲不動） */
    wheelZoomModifier?: 'none' | 'ctrl' | 'alt';
    /** 最多放大到畫面只剩這麼長的時間（毫秒） */
    minVisibleSpan?: number;
    /** v-model:highlightState：只看這個狀態（其他狀態淡化，並列出各機台累計時間） */
    highlightState?: string | null;
    /** v-model:selectedRow：選取的機台（列出狀態分布、稼動率、MTTR／MTBF） */
    selectedRow?: string | null;
    /** 圖例可點選只看某個狀態 */
    highlightable?: boolean;
    /** 點段落或 Enter 選取機台 */
    rowSelectable?: boolean;
    customRenderers?: {
        /** 自訂提示框內容（每行一個字串，加在時間範圍之下） */
        tooltip?: (event: StateTimelineEvent) => string[];
    };
}
declare function resetZoom(): void;
/** 縮放到某個時間範圍 */
declare function zoomTo(start: TimeInput, end: TimeInput): void;
/** 目前統計範圍內每台機台的統計 */
declare function getSummary(): StateSummary[];
declare var __VLS_1: {
    tooltipData: {
        color: string;
        durationText: string;
        rangeText: string;
        position: {
            containerX: number;
            containerY: number;
        };
        datum: Record<string, any>;
        row: string;
        rowLabel: string;
        state: string;
        stateLabel: string;
        start: Date;
        end: Date;
        duration: number;
        openEnded: boolean;
    } | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<StateTimelineProps, {
    containerRef: import("vue").Ref<HTMLDivElement | null, HTMLDivElement | null>;
    getSummary: typeof getSummary;
    resetZoom: typeof resetZoom;
    zoomTo: typeof zoomTo;
    /** 只看某個狀態；null 顯示全部 */
    highlight: (state: string | null) => void;
    /** 選取機台；null 取消 */
    selectRow: (row: string | null) => void;
    /** 某個狀態在各機台的累計時間（由多到少） */
    stateRanking: (state: string) => import(".").StateRankRow[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "chart-resize": (payload: {
        width: number;
        height: number;
    }) => any;
    "chart-ready": (payload: {
        width: number;
        height: number;
    }) => any;
    "tooltip-show": (payload: StateTimelineTooltip) => any;
    "tooltip-hide": () => any;
    "zoom-reset": () => any;
    "zoom-change": (payload: {
        timeDomain: [Date, Date];
    }) => any;
    "segment-hover": (payload: StateTimelineEvent) => any;
    "segment-click": (payload: StateTimelineEvent) => any;
    "summary-change": (payload: StateSummary[]) => any;
    "update:highlightState": (state: string | null) => any;
    "update:selectedRow": (row: string | null) => any;
}, string, import("vue").PublicProps, Readonly<StateTimelineProps> & Readonly<{
    "onChart-resize"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onChart-ready"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onTooltip-show"?: ((payload: StateTimelineTooltip) => any) | undefined;
    "onTooltip-hide"?: (() => any) | undefined;
    "onZoom-reset"?: (() => any) | undefined;
    "onZoom-change"?: ((payload: {
        timeDomain: [Date, Date];
    }) => any) | undefined;
    "onSegment-hover"?: ((payload: StateTimelineEvent) => any) | undefined;
    "onSegment-click"?: ((payload: StateTimelineEvent) => any) | undefined;
    "onSummary-change"?: ((payload: StateSummary[]) => any) | undefined;
    "onUpdate:highlightState"?: ((state: string | null) => any) | undefined;
    "onUpdate:selectedRow"?: ((row: string | null) => any) | undefined;
}>, {
    title: string;
    rows: StateTimelineRowInput[];
    margin: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    width: number;
    height: number;
    now: TimeInput | null;
    labelWidth: number | null;
    emptyText: string;
    rowHeight: number;
    timeFormat: ((d: Date) => string) | null;
    showSummary: boolean;
    states: StateDef[];
    summaryScope: "view" | "all";
    autoResize: boolean;
    debounceDelay: number;
    enableTooltip: boolean;
    wheelZoomModifier: "none" | "ctrl" | "alt";
    customRenderers: {
        /** 自訂提示框內容（每行一個字串，加在時間範圍之下） */
        tooltip?: (event: StateTimelineEvent) => string[];
    };
    showLegend: boolean;
    enableZoom: boolean;
    selectedRow: string | null;
    rowField: string;
    startField: string;
    endField: string | null;
    timeDomain: [TimeInput, TimeInput] | null;
    stateField: string;
    unknownStateColor: string;
    openEndTime: TimeInput | null;
    showNow: boolean;
    runStates: string[];
    downStates: string[];
    excludeStates: string[];
    utilizationThresholds: [number, number];
    sortRows: "none" | "utilization" | "downTime";
    summaryWidth: number;
    minVisibleSpan: number;
    highlightState: string | null;
    highlightable: boolean;
    rowSelectable: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
