import { type Ref } from 'vue';
import type { BrushMode, ChartAxisDomainEvent, ChartLayer, ChartLayerEvent, ChartMargin, ChartReadyEvent, ChartResizeEvent, ChartSelectionEvent, ContinuousScaleType, TooltipPayload, XDomain, XScaleType, YDomain } from './types/chart.types';
import type { TriggerLine } from './composables/faceChart/useFacetLayout';
/**
 * DualAxisComboChart —— 雙軸組合圖
 *
 * 這個檔案只放 props、狀態（縮放範圍、比例尺、尺寸）、生命週期與主渲染循環；
 * 版面、框選、拖曳軸、滾輪縮放、大量資料、提示與鍵盤、高亮、十字線與各圖層的繪製都在 composables/dualAxis/。
 */
export interface DualAxisComboChartProps {
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    /**
     * 四周留白；沒給的那幾邊由圖表決定：上方看有沒有標題，下方依 X 標籤的角度、軸標題與圖例的列數，
     * 左右固定 80（圖寬不到 480 時依刻度文字的寬度縮小）
     */
    margin?: Partial<ChartMargin>;
    /**
     * 圖層陣列。一張圖可疊多個圖層（例如柱狀 + 折線雙軸），
     * 每個圖層各自帶資料與取值函式，並以 yAxis 指定掛在哪一側。
     */
    layers: ChartLayer[];
    xScaleType?: XScaleType;
    xDomain?: XDomain | null;
    xAxisLabel?: string;
    xAxisFormat?: ((value: never) => string) | null;
    xAxisLabelRotate?: number;
    yLeftScaleType?: ContinuousScaleType;
    yLeftDomain?: YDomain | null;
    yLeftAxisLabel?: string;
    yLeftAxisFormat?: ((value: number) => string) | null;
    yRightScaleType?: ContinuousScaleType;
    yRightDomain?: YDomain | null;
    yRightAxisLabel?: string;
    yRightAxisFormat?: ((value: number) => string) | null;
    title?: string;
    showGrid?: boolean;
    animationDuration?: number;
    /** 沒有資料時顯示的文字；空字串為不顯示 */
    emptyText?: string;
    enableBrush?: boolean;
    brushMode?: BrushMode;
    enableAxisDrag?: boolean;
    showResetButton?: boolean;
    /**
     * 滑鼠滾輪縮放（像 Allegro）：在繪圖區以游標那一點為中心，X 與 Y 同時縮放；
     * 在 X 軸或左右 Y 軸的刻度上滾只縮放那一軸。觸控板左右滑動（或 Shift + 滾輪）平移 X 軸，
     * 按住滑鼠中鍵拖曳平移。已在全覽時往外滾會交還給頁面捲動。
     */
    enableWheelZoom?: boolean;
    /** 在繪圖區滾動時縮放哪些軸：'xy' 同時縮放 X 與 Y（以游標為中心）；'x' 只縮放 X（Y 維持不動） */
    wheelZoomAxes?: 'xy' | 'x';
    /**
     * 縮小與平移限制在資料範圍內（全覽時往外滾交還給頁面捲動）。
     * 預設 false：像 Allegro，可以縮到比全覽還小、平移到資料範圍外 ——
     * 游標在圖上時滾輪一律由圖表處理，頁面上圖表很多時可搭配 wheelZoomModifier='ctrl'
     */
    limitZoomToData?: boolean;
    /** 要按住哪個鍵才用滾輪縮放（'ctrl' 也接受 Mac 的 ⌘）；頁面上圖表很多時可設 'ctrl' 避免捲動頁面時誤觸 */
    wheelZoomModifier?: 'none' | 'ctrl' | 'alt';
    /** 最大放大倍率（相對全覽範圍） */
    maxZoomScale?: number;
    /**
     * 內建提示框。預設自動：用了 tooltip 插槽、或自己監聽 tooltip-show 時不顯示，才不會出現兩個；
     * true 為一律顯示、false 為一律不顯示（事件照樣送出）
     */
    enableTooltip?: boolean;
    /**
     * 什麼時候出現提示：'item' 滑到點或長條上；'axis' 滑鼠在繪圖區任何位置都讀最近的 X，並畫導引線與每條線的位置。
     * 'auto' 依圖層決定：用內建提示框、而且有不畫圓點的折線時用 'axis'（沒有東西可以滑到），其餘用 'item'
     */
    tooltipTrigger?: 'auto' | 'item' | 'axis';
    /** 可以用鍵盤逐筆查看（圖表成為一個 Tab 停駐點）；外層自己處理方向鍵時關掉 */
    keyboard?: boolean;
    /**
     * 要高亮的資料鍵（例如表格滑過的那一列、外部選取的批號）。
     * 每筆資料的鍵由圖層的 keyFn(datum, index) 產生；沒有 keyFn 時用 X 值（Date 以 ISO 字串比對）。
     * 對到的點與長條畫上標記，其餘的 SVG 元素淡化；null 取消高亮。
     * 搭配 layer-hover / layer-click 事件帶出的 key，就能雙向連動。
     */
    highlightKey?: string | number | Date | null;
    /**
     * 圖層「目前可見」的資料筆數超過此值時切換為大量資料模式：
     * 折線依像素降採樣（不畫圓點）、散點與長條改畫在 Canvas 上；滑鼠提示仍指到每一筆原始資料。
     * 放大到可見筆數低於此值時自動切回一般 SVG 模式。
     */
    largeDataThreshold?: number;
    /** 參考線，例如規格上下限或良率門檻 */
    triggerLines?: TriggerLine[];
    /** 滑鼠在繪圖區時畫一條垂直十字線並送出 crosshair-move（該位置的 X 值） */
    crosshair?: boolean;
    /**
     * 由外部指定十字線的 X 值（例如另一張圖 crosshair-move 送出的值）。
     * 滑鼠在本圖的繪圖區時以滑鼠位置為準；搭配 useChartSync() 不必自己接線
     */
    crosshairValue?: number | string | Date | null;
    /**
     * 隱藏的圖層（v-model:hidden-layers）；值是圖層的 name，沒有 name 時用圖例文字或 layer-索引。
     * 隱藏只影響繪製，座標軸範圍不變，切換時不會跳動
     */
    hiddenLayers?: string[];
    /** 點圖例（或鍵盤 Enter／空白鍵）可切換圖層顯示 */
    layerToggle?: boolean;
}
/**
 * 元件的事件（拆出去的 composables 用同一份型別）
 * @internal
 */
export interface DualAxisComboChartEmits {
    'layer-click': [payload: ChartLayerEvent];
    'layer-hover': [payload: ChartLayerEvent];
    'tooltip-show': [payload: TooltipPayload];
    'tooltip-hide': [];
    'chart-ready': [payload: ChartReadyEvent];
    /** 圖表尺寸變化（autoResize） */
    'chart-resize': [payload: ChartResizeEvent];
    /** Brush 選取範圍改變 */
    'selection-change': [payload: ChartSelectionEvent];
    /** 重置縮放 */
    'zoom-reset': [];
    /** 座標軸拖曳平移 */
    'axis-drag': [payload: ChartAxisDomainEvent];
    /** 滾輪縮放／平移；domain 為 null 代表回到全覽 */
    'wheel-zoom': [payload: ChartAxisDomainEvent];
    /** 十字線移動（crosshair 開啟時）：滑鼠所在的 X 值；離開繪圖區時為 null */
    'crosshair-move': [value: number | string | Date | null];
    /** 隱藏的圖層變更（v-model:hidden-layers） */
    'update:hiddenLayers': [keys: string[]];
}
declare function showAllLayers(): void;
declare var __VLS_1: {
    tooltipData: TooltipPayload<import(".").ChartDatum> | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<DualAxisComboChartProps, {
    containerRef: Ref<HTMLDivElement | null, HTMLDivElement | null>;
    svgRef: Ref<SVGSVGElement | null, SVGSVGElement | null>;
    /** 切換圖層顯示（key 為圖層 name，或圖例文字、layer-索引） */
    toggleLayer: (key: string) => void;
    /** 顯示全部圖層 */
    showAllLayers: typeof showAllLayers;
    /** 目前隱藏的圖層鍵 */
    hiddenLayers: () => string[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "selection-change": (payload: ChartSelectionEvent) => any;
    "chart-resize": (payload: ChartResizeEvent) => any;
    "chart-ready": (payload: ChartReadyEvent) => any;
    "tooltip-show": (payload: TooltipPayload<import(".").ChartDatum>) => any;
    "tooltip-hide": () => any;
    "layer-click": (payload: ChartLayerEvent<import(".").ChartDatum>) => any;
    "layer-hover": (payload: ChartLayerEvent<import(".").ChartDatum>) => any;
    "zoom-reset": () => any;
    "axis-drag": (payload: ChartAxisDomainEvent) => any;
    "wheel-zoom": (payload: ChartAxisDomainEvent) => any;
    "crosshair-move": (value: string | number | Date | null) => any;
    "update:hiddenLayers": (keys: string[]) => any;
}, string, import("vue").PublicProps, Readonly<DualAxisComboChartProps> & Readonly<{
    "onSelection-change"?: ((payload: ChartSelectionEvent) => any) | undefined;
    "onChart-resize"?: ((payload: ChartResizeEvent) => any) | undefined;
    "onChart-ready"?: ((payload: ChartReadyEvent) => any) | undefined;
    "onTooltip-show"?: ((payload: TooltipPayload<import(".").ChartDatum>) => any) | undefined;
    "onTooltip-hide"?: (() => any) | undefined;
    "onLayer-click"?: ((payload: ChartLayerEvent<import(".").ChartDatum>) => any) | undefined;
    "onLayer-hover"?: ((payload: ChartLayerEvent<import(".").ChartDatum>) => any) | undefined;
    "onZoom-reset"?: (() => any) | undefined;
    "onAxis-drag"?: ((payload: ChartAxisDomainEvent) => any) | undefined;
    "onWheel-zoom"?: ((payload: ChartAxisDomainEvent) => any) | undefined;
    "onCrosshair-move"?: ((value: string | number | Date | null) => any) | undefined;
    "onUpdate:hiddenLayers"?: ((keys: string[]) => any) | undefined;
}>, {
    title: string;
    margin: Partial<ChartMargin>;
    width: number;
    height: number;
    keyboard: boolean;
    emptyText: string;
    animationDuration: number;
    crosshair: boolean;
    autoResize: boolean;
    debounceDelay: number;
    xDomain: XDomain | null;
    yLeftDomain: YDomain | null;
    yRightDomain: YDomain | null;
    yLeftScaleType: ContinuousScaleType;
    yRightScaleType: ContinuousScaleType;
    yLeftAxisFormat: ((value: number) => string) | null;
    yRightAxisFormat: ((value: number) => string) | null;
    triggerLines: TriggerLine[];
    enableTooltip: boolean;
    xScaleType: XScaleType;
    xAxisLabel: string;
    xAxisFormat: ((value: never) => string) | null;
    xAxisLabelRotate: number;
    yLeftAxisLabel: string;
    yRightAxisLabel: string;
    showGrid: boolean;
    enableBrush: boolean;
    brushMode: BrushMode;
    enableAxisDrag: boolean;
    showResetButton: boolean;
    enableWheelZoom: boolean;
    wheelZoomAxes: "xy" | "x";
    limitZoomToData: boolean;
    wheelZoomModifier: "none" | "ctrl" | "alt";
    maxZoomScale: number;
    tooltipTrigger: "auto" | "item" | "axis";
    highlightKey: string | number | Date | null;
    largeDataThreshold: number;
    crosshairValue: number | string | Date | null;
    hiddenLayers: string[];
    layerToggle: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
