import { type LbElement, type LbStation, type LbStationLoad } from './utils/lineBalance';
/**
 * LineBalanceChart —— 線平衡圖（山積圖 / Yamazumi）
 *
 * 用途：找瓶頸站、算平衡率、試排作業元素。每站一根堆疊長條（每段是一個作業元素，依分類上色），
 * 疊上節拍時間（takt）線，超過的站標紅。上方摘要：瓶頸、平衡率、總工時、理論最少人數。
 *
 * - 多人站：週期 = 工時 / 人數（長條高度是週期）
 * - draggable：拖曳作業元素到別站，即時重新堆疊；送出 v-model:elements 與 move
 * - 鍵盤：Tab 進入後方向鍵在作業元素間移動；draggable 時 Enter / 空白鍵拿起、← → 換站、再按 Enter 放下（Esc 取消）
 * - 附隱藏的資料表（各站人數、工時、週期、是否超過節拍）
 */
export interface LineBalanceKind {
    key: string;
    label: string;
    color?: string;
}
interface LineBalanceChartProps {
    stations: LbStation[];
    /** 作業元素（v-model:elements） */
    elements: LbElement[];
    /** 節拍時間；null 不畫 */
    takt?: number | null;
    /** 節拍線可拖曳（或鍵盤方向鍵）調整，v-model:takt；用來試算換節拍後哪些站會超過、要幾個人 */
    draggableTakt?: boolean;
    /** 拖曳或方向鍵的最小調整量（Shift／PageUp／PageDown 為 10 倍） */
    taktStep?: number;
    /** 作業分類（顏色與圖例），例如加工 / 搬運 / 等待 */
    kinds?: LineBalanceKind[];
    /** 時間單位（軸與提示） */
    unit?: string;
    /** 可以拖曳作業元素到別站 */
    draggable?: boolean;
    /** 畫平均週期線（依人數加權） */
    showAverage?: boolean;
    title?: string;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    valueFormat?: ((value: number) => string) | null;
    emptyText?: string;
}
/** 設定節拍並 emit update:takt */
declare function setTakt(v: number): void;
declare const __VLS_export: import("vue").DefineComponent<LineBalanceChartProps, {
    /** 用程式設定節拍（同 v-model:takt） */
    setTakt: typeof setTakt;
    /** 目前的節拍（拖曳中為預覽值） */
    takt: () => number | null;
    /** 目前的各站工時與摘要 */
    summary: import("vue").ComputedRef<import("./index.js").LbSummary>;
    loads: import("vue").ComputedRef<LbStationLoad[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    move: (detail: {
        element: LbElement;
        from: string;
        to: string;
        elements: LbElement[];
    }) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:elements": (elements: LbElement[]) => any;
    "update:takt": (takt: number) => any;
    "element-click": (element: LbElement, station: LbStation) => any;
}, string, import("vue").PublicProps, Readonly<LineBalanceChartProps> & Readonly<{
    onMove?: ((detail: {
        element: LbElement;
        from: string;
        to: string;
        elements: LbElement[];
    }) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:elements"?: ((elements: LbElement[]) => any) | undefined;
    "onUpdate:takt"?: ((takt: number) => any) | undefined;
    "onElement-click"?: ((element: LbElement, station: LbStation) => any) | undefined;
}>, {
    title: string;
    unit: string;
    width: number;
    height: number;
    emptyText: string;
    draggable: boolean;
    takt: number | null;
    kinds: LineBalanceKind[];
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    draggableTakt: boolean;
    taktStep: number;
    showAverage: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
