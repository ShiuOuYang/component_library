import { type GanttRowDef, type GanttSnap } from './utils/gantt';
/**
 * GanttChart —— 甘特圖
 *
 * - 每筆資料是一個任務：開始、結束、所在的列（機台、工單、負責人…）、狀態、進度
 * - 同一列可以有多個任務（例如一台機台一天排好幾張工單）
 * - 沒有結束時間的任務畫成里程碑（菱形）
 * - 時間軸分上下兩層（月／日、日／時…），依縮放程度自動切換
 * - 滾輪捲動列；Ctrl（⌘）+ 滾輪或觸控板捏合縮放時間軸，拖曳平移、雙擊重設
 * - 只畫看得到的列：上千列、上萬筆任務也能順暢捲動
 * - 相依箭頭（完成才開始）；後續任務開始得比前置任務結束早時標紅
 * - 非工作日（例如週末、假日）畫上底色
 * - 排程檢查：showCritical 標出決定完成時間的關鍵路徑、showOverdue 標出逾期、showConflicts 標出同一列時間重疊的任務，‹ › 逐一跳過去
 * - editable：拖曳移動、拉兩端調整長短、方向鍵微調。元件不改資料 —— 送出 task-change，由呼叫端更新 data
 */
/** 一種狀態的顯示設定 */
export interface GanttStatusDef {
    /** 資料中的狀態值 */
    value: string;
    /** 圖例與提示框顯示的文字（預設同 value） */
    label?: string;
    /** 長條顏色 */
    color: string;
}
/** 列的設定：字串就是列值；物件可另給顯示文字 */
export type GanttRowInput = string | number | {
    value: string | number;
    label?: string;
};
/** 任務事件（task-hover、task-click）的 payload */
export interface GanttTaskEvent {
    datum: Record<string, any>;
    key: string;
    /** 所在列的值 */
    row: string;
    /** 長條開始的時間點 */
    start: Date;
    /** 長條結束的時間點（只寫日期且 inclusiveEndDate 時是隔天 00:00） */
    end: Date;
    status: string;
    milestone: boolean;
    /** 0～1；沒有進度時為 null */
    progress: number | null;
}
/** 編輯的方式 */
export type GanttChangeType = 'move' | 'resize-start' | 'resize-end';
/** task-change 的 payload：使用者拖曳或用鍵盤改了任務 */
export interface GanttTaskChange {
    datum: Record<string, any>;
    key: string;
    type: GanttChangeType;
    /** 新的開始時間 */
    start: Date;
    /** 新的結束時間點（只寫日期且 inclusiveEndDate 時是隔天 00:00） */
    end: Date;
    /** 新的結束日（只寫日期且 inclusiveEndDate 時是那一天 00:00，可直接存回日期字串；其他情況同 end） */
    displayEnd: Date;
    /** 新的列 */
    row: string;
    /** 改之前的值 */
    previous: {
        start: Date;
        end: Date;
        displayEnd: Date;
        row: string;
    };
}
/** 另外給的相依關係（前置任務 from 完成後，後續任務 to 才開始） */
export interface GanttDependency {
    from: string | number;
    to: string | number;
}
/** 滑鼠提示的資料 */
export interface GanttTooltip extends GanttTaskEvent {
    label: string;
    rowLabel: string;
    statusLabel: string;
    color: string;
    /** 相對圖表容器的位置 */
    position: {
        containerX: number;
        containerY: number;
        pageX: number;
        pageY: number;
    };
}
type Row = Record<string, any>;
interface GanttChartProps {
    width?: number;
    height?: number;
    /** 跟著容器大小調整（容器需有高度；autoHeight 時只跟寬度） */
    autoResize?: boolean;
    /** 高度依列數撐開，不捲動（忽略 height） */
    autoHeight?: boolean;
    /** ResizeObserver 防抖延遲（毫秒） */
    debounceDelay?: number;
    /** 圖表四周的留白 */
    margin?: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    data: Row[];
    /** 列的順序與顯示文字；沒給時照資料出現的順序。清單外的列接在後面 */
    rows?: GanttRowInput[] | null;
    /** 資料鍵的欄位（highlightKey、事件的 key）；沒有此欄位時用索引 */
    keyField?: string;
    /** 自訂資料鍵；優先於 keyField */
    keyFn?: ((datum: Row, index: number) => string) | null;
    /** 所在列的欄位；空白時任務自成一列 */
    rowField?: string;
    /** 任務名稱的欄位 */
    labelField?: string;
    /** 開始時間的欄位（Date、毫秒數或日期字串） */
    startField?: string;
    /** 結束時間的欄位；空白時畫成里程碑 */
    endField?: string;
    /** 進度的欄位（0～100） */
    progressField?: string;
    statusField?: string;
    /** 為真時畫成里程碑 */
    milestoneField?: string;
    /** 前置任務的欄位：一個鍵、鍵的陣列或以逗號分隔的字串（完成後本任務才開始） */
    dependencyField?: string;
    /** 狀態清單（決定顏色與圖例順序） */
    statuses?: GanttStatusDef[];
    /** 不在 statuses 裡的狀態用的顏色 */
    otherColor?: string;
    /** 隱藏的狀態（可用 v-model:hidden-statuses 雙向綁定） */
    hiddenStatuses?: string[];
    /** 預設顯示的時間範圍；未指定時依資料（含 domainPadding） */
    timeDomain?: [Date | number | string, Date | number | string] | null;
    /** 自動範圍兩端外推的比例 */
    domainPadding?: number;
    /** 結束時間只寫日期（2026-10-24）時，算到那一天結束 */
    inclusiveEndDate?: boolean;
    /** 下層刻度的格式；未指定時依縮放程度自動選 */
    timeFormat?: ((date: Date) => string) | null;
    /** 非工作的星期（0 = 星期日，6 = 星期六），畫上底色 */
    nonWorkingDays?: number[];
    /** 假日（日期），畫上底色 */
    holidays?: (Date | number | string)[];
    /** 每列高度（px） */
    rowHeight?: number;
    /** 長條高度（px） */
    barHeight?: number;
    /** 左側列名欄寬（px） */
    labelWidth?: number;
    /** 列名欄的標題（時間軸左邊） */
    labelHeader?: string;
    /** 長條圓角 */
    barRadius?: number;
    title?: string;
    showLegend?: boolean;
    /** 圖例顯示各狀態筆數 */
    showCounts?: boolean;
    showGrid?: boolean;
    /** 標出今天 */
    showToday?: boolean;
    /** 「今天」的時間；未指定時用現在時間（每分鐘更新） */
    today?: Date | number | string | null;
    /** 在長條上（放不下時在右邊）顯示任務名稱 */
    showBarLabels?: boolean;
    /** 在長條底部畫出進度（0% 與 100% 不畫） */
    showProgress?: boolean;
    /** 沒有任務時的提示 */
    emptyText?: string;
    /** 畫出相依箭頭 */
    showDependencies?: boolean;
    /** 標出關鍵路徑（決定最後完成時間的那一串任務，需要相依關係） */
    showCritical?: boolean;
    /** 只強調關鍵路徑，其他任務變淡（v-model:criticalOnly） */
    criticalOnly?: boolean;
    /** 標出逾期：該結束了還沒完成的任務 */
    showOverdue?: boolean;
    /** 算完成的狀態（逾期判斷用；進度 100% 也算完成） */
    doneStatuses?: string[];
    /** 標出同一列時間重疊的任務 */
    showConflicts?: boolean;
    /** 另外給的相依關係（與 dependencyField 合併） */
    dependencies?: GanttDependency[] | null;
    enableTooltip?: boolean;
    /** 縮放時間軸、拖曳平移、雙擊重設 */
    enableZoom?: boolean;
    /** 要按住哪個鍵才用滾輪縮放；預設 'ctrl'，一般滾輪留給列的捲動（'ctrl' 也接受 ⌘ 與觸控板捏合） */
    wheelZoomModifier?: 'none' | 'ctrl' | 'alt';
    /** 最大放大倍率 */
    maxZoomScale?: number;
    showResetButton?: boolean;
    /** 要標出的任務鍵（對應 keyFn / keyField） */
    highlightKey?: string | number | null;
    /** 可以拖曳移動、拉兩端調整長短、用方向鍵微調；改動用 task-change 送出，元件不改資料 */
    editable?: boolean;
    /** 拖曳（或上下鍵）可以換到別的列 */
    allowRowChange?: boolean;
    /** 吸附：'auto' 依縮放程度（看日以天、看時以 15 分…）；數字為毫秒；null 不吸附 */
    snap?: GanttSnap;
    customRenderers?: {
        /** 自訂長條顏色（優先於 statuses） */
        barColor?: (datum: Row, task: GanttTaskEvent) => string | null | undefined;
        /** 自訂長條上的文字 */
        barLabel?: (datum: Row, task: GanttTaskEvent) => string;
        /** 自訂提示框內容（每行一個字串，標題列之下） */
        tooltip?: (datum: Row, task: GanttTaskEvent) => string[];
    };
}
type CheckKind = 'overdue' | 'conflict';
/** 跳到下一個（1）或上一個（−1）逾期任務／重疊的地方，並捲到畫面裡；沒有時回傳 false */
declare function jumpCheck(kind: CheckKind, dir: 1 | -1): boolean;
/** 回到預設範圍 */
declare function resetZoom(): void;
/** 捲到某一列（放在最上面）；找不到時回傳 false */
declare function scrollToRow(row: string | number): boolean;
/**
 * 讓某個任務出現在畫面上：列捲進視窗；任務在目前的時間範圍外時，把它移到中間。
 * 找不到時回傳 false。
 */
declare function scrollToTask(key: string | number): boolean;
declare var __VLS_1: {
    row: GanttRowDef;
    index: number;
    tasks: Row[];
}, __VLS_3: {
    tooltipData: {
        label: string;
        rowLabel: string;
        statusLabel: string;
        color: string;
        position: {
            containerX: number;
            containerY: number;
            pageX: number;
            pageY: number;
        };
        datum: Record<string, any>;
        key: string;
        row: string;
        start: Date;
        end: Date;
        status: string;
        milestone: boolean;
        progress: number | null;
    } | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    'row-label'?: (props: typeof __VLS_1) => any;
} & {
    tooltip?: (props: typeof __VLS_3) => any;
};
declare const __VLS_base: import("vue").DefineComponent<GanttChartProps, {
    resetZoom: typeof resetZoom;
    scrollToRow: typeof scrollToRow;
    scrollToTask: typeof scrollToTask;
    containerRef: import("vue").Ref<HTMLDivElement | null, HTMLDivElement | null>;
    /** 關鍵路徑、逾期、同列重疊的任務鍵（需要開對應的 show*） */
    checks: () => {
        critical: string[];
        overdue: string[];
        conflicts: {
            first: string;
            second: string;
            start: Date;
            end: Date;
        }[];
    };
    /** 跳到下一個（1）或上一個（−1）逾期任務（'overdue'）或重疊的地方（'conflict'） */
    jumpCheck: typeof jumpCheck;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "row-click": (payload: {
        row: string;
        label: string;
        tasks: Row[];
    }) => any;
    "chart-resize": (payload: {
        width: number;
        height: number;
    }) => any;
    "chart-ready": (payload: {
        width: number;
        height: number;
    }) => any;
    "tooltip-show": (payload: GanttTooltip) => any;
    "tooltip-hide": () => any;
    "zoom-reset": () => any;
    "zoom-change": (payload: {
        timeDomain: [Date, Date];
        scale: number;
    }) => any;
    "legend-toggle": (payload: {
        status: string;
        hidden: boolean;
    }) => any;
    "update:hiddenStatuses": (value: string[]) => any;
    "task-hover": (payload: GanttTaskEvent) => any;
    "task-click": (payload: GanttTaskEvent) => any;
    "task-change": (payload: GanttTaskChange) => any;
    "update:criticalOnly": (value: boolean) => any;
}, string, import("vue").PublicProps, Readonly<GanttChartProps> & Readonly<{
    "onRow-click"?: ((payload: {
        row: string;
        label: string;
        tasks: Row[];
    }) => any) | undefined;
    "onChart-resize"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onChart-ready"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onTooltip-show"?: ((payload: GanttTooltip) => any) | undefined;
    "onTooltip-hide"?: (() => any) | undefined;
    "onZoom-reset"?: (() => any) | undefined;
    "onZoom-change"?: ((payload: {
        timeDomain: [Date, Date];
        scale: number;
    }) => any) | undefined;
    "onLegend-toggle"?: ((payload: {
        status: string;
        hidden: boolean;
    }) => any) | undefined;
    "onUpdate:hiddenStatuses"?: ((value: string[]) => any) | undefined;
    "onTask-hover"?: ((payload: GanttTaskEvent) => any) | undefined;
    "onTask-click"?: ((payload: GanttTaskEvent) => any) | undefined;
    "onTask-change"?: ((payload: GanttTaskChange) => any) | undefined;
    "onUpdate:criticalOnly"?: ((value: boolean) => any) | undefined;
}>, {
    title: string;
    rows: GanttRowInput[] | null;
    margin: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    width: number;
    height: number;
    today: Date | number | string | null;
    labelWidth: number;
    emptyText: string;
    rowHeight: number;
    editable: boolean;
    timeFormat: ((date: Date) => string) | null;
    showToday: boolean;
    statuses: GanttStatusDef[];
    keyField: string;
    autoResize: boolean;
    debounceDelay: number;
    labelField: string;
    enableTooltip: boolean;
    showGrid: boolean;
    showResetButton: boolean;
    wheelZoomModifier: "none" | "ctrl" | "alt";
    maxZoomScale: number;
    highlightKey: string | number | null;
    customRenderers: {
        /** 自訂長條顏色（優先於 statuses） */
        barColor?: (datum: Row, task: GanttTaskEvent) => string | null | undefined;
        /** 自訂長條上的文字 */
        barLabel?: (datum: Row, task: GanttTaskEvent) => string;
        /** 自訂提示框內容（每行一個字串，標題列之下） */
        tooltip?: (datum: Row, task: GanttTaskEvent) => string[];
    };
    statusField: string;
    keyFn: ((datum: Row, index: number) => string) | null;
    otherColor: string;
    hiddenStatuses: string[];
    domainPadding: number;
    showLegend: boolean;
    showCounts: boolean;
    enableZoom: boolean;
    barHeight: number;
    autoHeight: boolean;
    rowField: string;
    startField: string;
    endField: string;
    progressField: string;
    milestoneField: string;
    dependencyField: string;
    timeDomain: [Date | number | string, Date | number | string] | null;
    inclusiveEndDate: boolean;
    nonWorkingDays: number[];
    holidays: (Date | number | string)[];
    labelHeader: string;
    barRadius: number;
    showBarLabels: boolean;
    showProgress: boolean;
    showDependencies: boolean;
    showCritical: boolean;
    criticalOnly: boolean;
    showOverdue: boolean;
    doneStatuses: string[];
    showConflicts: boolean;
    dependencies: GanttDependency[] | null;
    allowRowChange: boolean;
    snap: GanttSnap;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
