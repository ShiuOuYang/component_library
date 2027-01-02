import { type WaferRegion, type WaferRegionSummary, type WaferGrid, type WaferNotch, type WaferShape } from './utils/waferMap';
/**
 * WaferMap —— 晶圓圖／面板圖
 *
 * 每筆資料是一顆晶粒（die）：行列座標 (x, y) 加上 bin（分類）或量測值。
 * - bin 模式：每個 bin 一個顏色，標題列顯示良率；圖例點一下把該 bin 淡化（不移除 —— 位置分佈本身就是資訊）
 * - 數值模式（給 valueField）：依數值上連續色階，看參數在晶圓上的分佈（中心高、邊緣低…）
 * - rings：把晶圓分成幾圈同心環，各圈分別算良率（邊緣良率損失一眼看出來）
 * - 晶粒畫在 Canvas（數萬顆也順），外框、缺口、游標畫在 SVG
 * - 鍵盤：Tab 進入後方向鍵逐顆移動（跳過空格）、Enter 等同點擊，目前晶粒以 aria-live 念出
 */
type Row = Record<string, any>;
/** 一個 bin 的顯示設定 */
export interface WaferBin {
    value: string | number;
    label?: string;
    color: string;
    /** 算良品；不設定時看 passBins */
    pass?: boolean;
}
/** 晶粒的資訊（事件與提示框用） */
export interface WaferDieInfo {
    x: number;
    y: number;
    bin: string;
    binLabel: string;
    value: number | null;
    pass: boolean;
    datum: Row;
    index: number;
}
interface WaferMapProps {
    data: Row[];
    width?: number;
    height?: number;
    /** 跟著容器大小調整（容器需有高度） */
    autoResize?: boolean;
    debounceDelay?: number;
    xField?: string;
    yField?: string;
    binField?: string;
    /** 給了就是數值模式：依這個欄位的數值上色 */
    valueField?: string;
    /** 資料鍵的欄位（highlightKey 用）；沒有時用索引 */
    keyField?: string;
    /** 外形：晶圓（圓）或面板（矩形） */
    shape?: WaferShape;
    /** 定位缺口的位置（只有晶圓有） */
    notch?: WaferNotch;
    /** y 往上增加（預設往下，第 0 列在最上面） */
    flipY?: boolean;
    /** 晶粒寬高比（寬 / 高） */
    dieAspect?: number;
    /** 晶粒之間的間隙（像素）；晶粒小於 4px 時自動不留 */
    dieGap?: number;
    /** 固定格線範圍（多片晶圓並排比較時讓大小一致）；不給時依資料 */
    grid?: WaferGrid | null;
    /** bin 設定；資料裡有但沒設定的 bin 自動配色 */
    bins?: WaferBin[];
    /** 沒有在 bins 指定 pass 時，哪些 bin 算良品 */
    passBins?: Array<string | number>;
    /** 淡化的 bin（v-model:hidden-bins） */
    hiddenBins?: Array<string | number>;
    /** 數值模式的色階範圍；不給時依資料 */
    valueDomain?: [number, number] | null;
    /** 數值模式的色階（兩個以上的顏色，低 → 高）；不給時用 viridis */
    valueColors?: string[] | null;
    valueFormat?: ((v: number) => string) | null;
    /** 分成幾圈算分區良率（0 為不分） */
    rings?: number;
    title?: string;
    showYield?: boolean;
    showLegend?: boolean;
    enableTooltip?: boolean;
    /** 自訂提示框內容（每行一個字串） */
    tooltipFormatter?: ((info: WaferDieInfo) => string[]) | null;
    /** 要框起來的晶粒（對應 keyField） */
    highlightKey?: string | number | null;
    /** 拖曳（或 Shift + 方向鍵）框選一塊區域，下方顯示區域良率與全片的差距（數值模式顯示平均、最小、最大） */
    regionSelect?: boolean;
    /** v-model:region：框選的區域（格座標，含兩端） */
    region?: WaferRegion | null;
    emptyText?: string;
}
declare function draw(): void;
declare const __VLS_export: import("vue").DefineComponent<WaferMapProps, {
    /** 重新繪製（容器以外的原因改變大小時） */
    redraw: typeof draw;
    /** 目前的良率統計 */
    summary: () => import(".").YieldSummary;
    /** 框選區域（同 v-model:region；null 清除） */
    setRegion: (r: WaferRegion | null) => void;
    /** 清除框選 */
    clearRegion: () => void;
    /** 框選區域的統計（沒有框選時為 null） */
    regionSummary: () => WaferRegionSummary | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "die-click": (info: WaferDieInfo) => any;
    "die-hover": (info: WaferDieInfo | null) => any;
    "update:hiddenBins": (bins: string[]) => any;
    "update:region": (region: WaferRegion | null) => any;
}, string, import("vue").PublicProps, Readonly<WaferMapProps> & Readonly<{
    "onDie-click"?: ((info: WaferDieInfo) => any) | undefined;
    "onDie-hover"?: ((info: WaferDieInfo | null) => any) | undefined;
    "onUpdate:hiddenBins"?: ((bins: string[]) => any) | undefined;
    "onUpdate:region"?: ((region: WaferRegion | null) => any) | undefined;
}>, {
    title: string;
    width: number;
    height: number;
    grid: WaferGrid | null;
    region: WaferRegion | null;
    emptyText: string;
    shape: WaferShape;
    flipY: boolean;
    keyField: string;
    autoResize: boolean;
    debounceDelay: number;
    valueField: string;
    valueFormat: ((v: number) => string) | null;
    enableTooltip: boolean;
    highlightKey: string | number | null;
    xField: string;
    yField: string;
    valueDomain: [number, number] | null;
    rings: number;
    showLegend: boolean;
    binField: string;
    notch: WaferNotch;
    dieAspect: number;
    dieGap: number;
    bins: WaferBin[];
    passBins: Array<string | number>;
    hiddenBins: Array<string | number>;
    valueColors: string[] | null;
    showYield: boolean;
    tooltipFormatter: ((info: WaferDieInfo) => string[]) | null;
    regionSelect: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
