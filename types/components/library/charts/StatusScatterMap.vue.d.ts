/**
 * StatusScatterMap —— 依狀態著色的座標散佈圖（探針點／量測點分佈）
 *
 * - 每筆資料是一個 (x, y) 位置與一個狀態（PASS / NEARFAIL / FAIL…），狀態決定顏色
 * - X、Y 預設等比例：座標是實體位置時，圖形不會被拉扁
 * - 資料點畫在 Canvas：數萬點也順；hover / 點擊用座標命中測試
 * - 圖例點一下隱藏 / 顯示該狀態；滾輪以游標為中心縮放、拖曳平移、雙擊重設
 * - highlightKey：外部（例如表格選取）指定一筆資料，在圖上標出位置
 */
/** 一種狀態的顯示設定 */
export interface StatusDef {
    /** 資料中的狀態值 */
    value: string;
    /** 圖例與提示框顯示的文字（預設同 value） */
    label?: string;
    /** 點的顏色 */
    color: string;
}
/** 滑鼠提示的資料 */
export interface StatusScatterTooltip {
    datum: Record<string, any>;
    key: string;
    status: string;
    statusLabel: string;
    color: string;
    x: number;
    y: number;
    /** 相對圖表容器的位置 */
    position: {
        containerX: number;
        containerY: number;
        pageX: number;
        pageY: number;
    };
}
/** 框選範圍（資料座標，兩端已排序） */
export interface StatusScatterSelection {
    x: [number, number];
    y: [number, number];
}
/** 框選結果：範圍、框內可見點的鍵與各狀態筆數 */
export interface StatusScatterSelectionInfo {
    box: StatusScatterSelection | null;
    keys: string[];
    counts: {
        status: string;
        label: string;
        color: string;
        count: number;
    }[];
    total: number;
}
type Row = Record<string, any>;
interface StatusScatterMapProps {
    width?: number;
    height?: number;
    /** 跟著容器大小調整（容器需有高度） */
    autoResize?: boolean;
    /** ResizeObserver 防抖延遲（毫秒） */
    debounceDelay?: number;
    margin?: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    data: Row[];
    xField?: string;
    yField?: string;
    statusField?: string;
    /** 資料鍵的欄位（highlightKey、事件的 key）；沒有此欄位時用索引 */
    keyField?: string;
    /** 自訂資料鍵；優先於 keyField */
    keyFn?: ((datum: Row, index: number) => string) | null;
    /** 狀態清單；順序就是繪製順序，後面的畫在上層 */
    statuses?: StatusDef[];
    /** 不在 statuses 裡的狀態用的顏色 */
    otherColor?: string;
    /** 隱藏的狀態（可用 v-model:hidden-statuses 雙向綁定） */
    hiddenStatuses?: string[];
    /** X 範圍；未指定時依資料（含 padding） */
    xDomain?: [number, number] | null;
    yDomain?: [number, number] | null;
    /** 自動範圍兩端外推的比例 */
    domainPadding?: number;
    /** X、Y 每單位像素相同（實體座標建議開啟） */
    equalAspect?: boolean;
    xAxisLabel?: string;
    yAxisLabel?: string;
    /** 一般刻度格式 */
    tickFormat?: ((value: number) => string) | null;
    /** 範圍端點刻度格式（預設一位小數，如 15,643.0） */
    endTickFormat?: ((value: number) => string) | null;
    /** 在軸的兩端標出範圍端點值 */
    showEndTicks?: boolean;
    title?: string;
    pointRadius?: number;
    pointOpacity?: number;
    showGrid?: boolean;
    showLegend?: boolean;
    /** 圖例顯示各狀態筆數 */
    showCounts?: boolean;
    enableTooltip?: boolean;
    /** 滾輪縮放、拖曳平移、雙擊重設 */
    enableZoom?: boolean;
    /** 要按住哪個鍵才用滾輪縮放（'ctrl' 也接受 Mac 的 ⌘） */
    wheelZoomModifier?: 'none' | 'ctrl' | 'alt';
    maxZoomScale?: number;
    showResetButton?: boolean;
    /** 要標出的資料鍵（對應 keyFn / keyField） */
    highlightKey?: string | number | null;
    /** Shift + 拖曳框選一塊區域，統計框內各狀態筆數 */
    enableBoxSelect?: boolean;
    /** 框選範圍（資料座標；可用 v-model:selection 雙向綁定） */
    selection?: StatusScatterSelection | null;
    /** 框選時框外的點淡化到原本不透明度的幾成 */
    dimOpacity?: number;
    customRenderers?: {
        /** 自訂點的形狀：在 Canvas 上畫一個點 */
        point?: (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, datum: Row) => void;
        /** 自訂提示框內容（每行一個字串） */
        tooltip?: (datum: Row, info: {
            x: number;
            y: number;
            status: string;
            key: string;
        }) => string[];
    };
}
/** 設定框選範圍（null 清除） */
declare function setSelection(box: StatusScatterSelection | null): void;
declare function clearSelection(): void;
/** 回到全覽 */
declare function resetZoom(): void;
declare var __VLS_1: {
    tooltipData: {
        datum: Record<string, any>;
        key: string;
        status: string;
        statusLabel: string;
        color: string;
        x: number;
        y: number;
        position: {
            containerX: number;
            containerY: number;
            pageX: number;
            pageY: number;
        };
    } | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<StatusScatterMapProps, {
    resetZoom: typeof resetZoom;
    containerRef: import("vue").Ref<HTMLDivElement | null, HTMLDivElement | null>;
    /** 目前的框選結果 */
    getSelection: () => StatusScatterSelectionInfo;
    setSelection: typeof setSelection;
    clearSelection: typeof clearSelection;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "selection-change": (payload: StatusScatterSelectionInfo) => any;
    "chart-resize": (payload: {
        width: number;
        height: number;
    }) => any;
    "chart-ready": (payload: {
        width: number;
        height: number;
    }) => any;
    "point-hover": (payload: Omit<StatusScatterTooltip, "position" | "color" | "statusLabel">) => any;
    "tooltip-show": (payload: StatusScatterTooltip) => any;
    "tooltip-hide": () => any;
    "point-click": (payload: Omit<StatusScatterTooltip, "position" | "color" | "statusLabel">) => any;
    "zoom-reset": () => any;
    "zoom-change": (payload: {
        xDomain: [number, number];
        yDomain: [number, number];
        scale: number;
    }) => any;
    "legend-toggle": (payload: {
        status: string;
        hidden: boolean;
    }) => any;
    "update:hiddenStatuses": (value: string[]) => any;
    "update:selection": (value: StatusScatterSelection | null) => any;
}, string, import("vue").PublicProps, Readonly<StatusScatterMapProps> & Readonly<{
    "onSelection-change"?: ((payload: StatusScatterSelectionInfo) => any) | undefined;
    "onChart-resize"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onChart-ready"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-hover"?: ((payload: Omit<StatusScatterTooltip, "position" | "color" | "statusLabel">) => any) | undefined;
    "onTooltip-show"?: ((payload: StatusScatterTooltip) => any) | undefined;
    "onTooltip-hide"?: (() => any) | undefined;
    "onPoint-click"?: ((payload: Omit<StatusScatterTooltip, "position" | "color" | "statusLabel">) => any) | undefined;
    "onZoom-reset"?: (() => any) | undefined;
    "onZoom-change"?: ((payload: {
        xDomain: [number, number];
        yDomain: [number, number];
        scale: number;
    }) => any) | undefined;
    "onLegend-toggle"?: ((payload: {
        status: string;
        hidden: boolean;
    }) => any) | undefined;
    "onUpdate:hiddenStatuses"?: ((value: string[]) => any) | undefined;
    "onUpdate:selection"?: ((value: StatusScatterSelection | null) => any) | undefined;
}>, {
    title: string;
    margin: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    width: number;
    height: number;
    selection: StatusScatterSelection | null;
    statuses: StatusDef[];
    keyField: string;
    autoResize: boolean;
    debounceDelay: number;
    xDomain: [number, number] | null;
    yDomain: [number, number] | null;
    enableTooltip: boolean;
    xAxisLabel: string;
    showGrid: boolean;
    showResetButton: boolean;
    wheelZoomModifier: "none" | "ctrl" | "alt";
    maxZoomScale: number;
    highlightKey: string | number | null;
    xField: string;
    yField: string;
    yAxisLabel: string;
    customRenderers: {
        /** 自訂點的形狀：在 Canvas 上畫一個點 */
        point?: (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, datum: Row) => void;
        /** 自訂提示框內容（每行一個字串） */
        tooltip?: (datum: Row, info: {
            x: number;
            y: number;
            status: string;
            key: string;
        }) => string[];
    };
    pointRadius: number;
    statusField: string;
    keyFn: ((datum: Row, index: number) => string) | null;
    otherColor: string;
    hiddenStatuses: string[];
    domainPadding: number;
    equalAspect: boolean;
    tickFormat: ((value: number) => string) | null;
    endTickFormat: ((value: number) => string) | null;
    showEndTicks: boolean;
    pointOpacity: number;
    showLegend: boolean;
    showCounts: boolean;
    enableZoom: boolean;
    enableBoxSelect: boolean;
    dimOpacity: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
