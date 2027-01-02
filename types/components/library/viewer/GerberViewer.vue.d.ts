import type { ImageTree } from '@tracespace/plotter';
import type { GerberUnits, ParsedLayer, MoveCommand } from './gerber/gerber.types';
/**
 * GerberViewer —— PCB Gerber（RS-274X）、鑽孔檔的檢視器：圖層開關、縮放、平移
 */
/** 外部傳入的圖層定義 */
export interface GerberLayerInput {
    src?: string;
    gerberText?: string;
    name?: string;
    color?: string;
    visible?: boolean;
}
interface GerberViewerProps {
    /** 單一 Gerber URL（向下相容） */
    src?: string;
    /** 單一 Gerber 原始文字（向下相容） */
    gerberText?: string;
    /** 單一模式填充色（向下相容） */
    fillColor?: string;
    /** 多圖層定義（優先於 src / gerberText） */
    layers?: GerberLayerInput[];
    /** 背景色 */
    backgroundColor?: string;
    /** 是否顯示資訊面板 */
    showInfo?: boolean;
    /** 是否顯示縮放按鈕 */
    showControls?: boolean;
    /** 是否顯示圖層面板（多圖層時自動啟用） */
    showLayerPanel?: boolean;
    /** 是否自動響應容器 resize */
    autoResize?: boolean;
    /** 邊距 (px) */
    padding?: number;
    /** 最大縮放倍率 */
    maxZoom?: number;
    /** 最小縮放倍率 */
    minZoom?: number;
    /** 是否顯示 D02 移動軌跡（EDA 工具路徑分析用） */
    showMovePath?: boolean;
}
/** 載入完成後回報的圖形資訊 */
export interface GerberImageInfo {
    units: GerberUnits;
    shapeCount: number;
    sizeText: string;
}
/**
 * 檢視器持有的圖層物件。
 *
 * imageTree / parsed 的內容量可達數萬個節點，而元件只需要「有沒有」與
 * 「拿去畫」，不需要深層響應式，因此指派時一律 markRaw，避免 Vue
 * 為整棵樹建 Proxy。
 */
interface ViewerLayer {
    id: string;
    /** 認是哪一層：名稱（同名的加上第幾個） */
    key: string;
    src: string;
    gerberText: string;
    name: string;
    color: string;
    visible: boolean;
    loading: boolean;
    error: string | null;
    imageTree: ImageTree | null;
    parsed: ParsedLayer | null;
    /** 載入到的原始檔內容；D02 軌跡要用它再掃一次 */
    source: string;
    /** D02 軌跡，第一次要顯示時才算（null = 還沒算過） */
    movePaths: MoveCommand[] | null;
}
declare function toggleLayer(layer: ViewerLayer): void;
declare function reload(): void;
declare const __VLS_export: import("vue").DefineComponent<GerberViewerProps, {
    zoomIn: () => void;
    zoomOut: () => void;
    resetView: () => void;
    reload: typeof reload;
    toggleLayer: typeof toggleLayer;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    error: (payload: {
        message: string;
    }) => any;
    loaded: (payload: {
        info: GerberImageInfo | null;
        layerCount: number;
        successCount: number;
    }) => any;
    "zoom-change": (payload: {
        zoom: number;
    }) => any;
}, string, import("vue").PublicProps, Readonly<GerberViewerProps> & Readonly<{
    onError?: ((payload: {
        message: string;
    }) => any) | undefined;
    onLoaded?: ((payload: {
        info: GerberImageInfo | null;
        layerCount: number;
        successCount: number;
    }) => any) | undefined;
    "onZoom-change"?: ((payload: {
        zoom: number;
    }) => any) | undefined;
}>, {
    layers: GerberLayerInput[];
    src: string;
    backgroundColor: string;
    padding: number;
    minZoom: number;
    maxZoom: number;
    showControls: boolean;
    autoResize: boolean;
    fillColor: string;
    gerberText: string;
    showInfo: boolean;
    showLayerPanel: boolean;
    showMovePath: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
