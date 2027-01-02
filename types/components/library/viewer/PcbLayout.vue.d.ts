import type { PcbData, PcbElement, PcbElementType } from './pcb/pcb.types';
/**
 * PcbLayout —— PCB 佈局檢視器：吃整理好的資料（板框、走線、焊盤、零件），圖層開關、點選看內容、縮放、平移
 */
interface PcbLayoutProps {
    /**
     * PCB 資料 — 結構化 JSON。
     * 有 layers 時依圖層分組，否則直接吃 elements 並依 type 自動分層。
     * 各元素的欄位定義見 pcb/pcb.types.ts。
     */
    data: PcbData;
    /** 背景色 */
    backgroundColor?: string;
    /** 自訂顏色映射，例如 { trace: '#xxx', pad: '#xxx' } */
    colorMap?: Partial<Record<PcbElementType, string>>;
    /** 是否顯示資訊面板 */
    showInfo?: boolean;
    /** 是否顯示縮放按鈕 */
    showControls?: boolean;
    /** 是否顯示圖層面板 */
    showLayerPanel?: boolean;
    /** 是否自動響應容器 resize */
    autoResize?: boolean;
    /** 邊距 (px) */
    padding?: number;
    /** 最大縮放倍率 */
    maxZoom?: number;
    /** 最小縮放倍率 */
    minZoom?: number;
    /** 預設走線寬度 (mm) */
    defaultTraceWidth?: number;
    /** 預設焊盤大小 (mm) */
    defaultPadSize?: number;
    /** 是否顯示元件 refDes 標籤 */
    showRefDes?: boolean;
}
/** 載入完成後回報的板子資訊 */
export interface PcbBoardInfo {
    units: string;
    elementCount: number;
    sizeText: string;
}
/** 互動事件的載荷 */
export interface PcbElementEvent {
    event: MouseEvent;
    data: PcbElement;
}
/** 元件內部持有的圖層 */
interface PcbViewerLayer {
    id: string;
    /** 認是哪一層：名稱（同名的加上第幾個） */
    key: string;
    name: string;
    color: string;
    visible: boolean;
    elements: PcbElement[];
}
declare function toggleLayer(layer: PcbViewerLayer): void;
declare function renderChart(): Promise<void>;
declare const __VLS_export: import("vue").DefineComponent<PcbLayoutProps, {
    zoomIn: () => void;
    zoomOut: () => void;
    resetView: () => void;
    toggleLayer: typeof toggleLayer;
    forceRender: typeof renderChart;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    error: (payload: {
        message: string;
    }) => any;
    loaded: (payload: {
        info: PcbBoardInfo | null;
        layerCount: number;
    }) => any;
    "zoom-change": (payload: {
        zoom: number;
    }) => any;
    "element-click": (payload: PcbElementEvent) => any;
    "element-hover": (payload: PcbElementEvent | null) => any;
}, string, import("vue").PublicProps, Readonly<PcbLayoutProps> & Readonly<{
    onError?: ((payload: {
        message: string;
    }) => any) | undefined;
    onLoaded?: ((payload: {
        info: PcbBoardInfo | null;
        layerCount: number;
    }) => any) | undefined;
    "onZoom-change"?: ((payload: {
        zoom: number;
    }) => any) | undefined;
    "onElement-click"?: ((payload: PcbElementEvent) => any) | undefined;
    "onElement-hover"?: ((payload: PcbElementEvent | null) => any) | undefined;
}>, {
    backgroundColor: string;
    padding: number;
    minZoom: number;
    maxZoom: number;
    showControls: boolean;
    autoResize: boolean;
    colorMap: Partial<Record<PcbElementType, string>>;
    showInfo: boolean;
    showLayerPanel: boolean;
    defaultTraceWidth: number;
    defaultPadSize: number;
    showRefDes: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
