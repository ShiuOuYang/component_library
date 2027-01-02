import { type HexCore } from './utils/hexbin';
import { type BrushRange } from './utils/marginalScatter';
/**
 * HexbinChart —— 六角密度圖
 *
 * 上萬筆量測畫成散佈圖會糊成一片，看不出哪裡最密。把平面切成六角格、數每格有幾個點，
 * 顏色越深代表越密：SPI 錫膏厚度 vs 面積、每片晶圓的兩個參數、機台的溫度 vs 電流。
 *
 * - 滑過一格看點數、佔比與這格裡的點的 x / y 範圍；色階上會標出這格的位置
 * - 點一格選取（v-model:selected-bin）：外框加粗、畫出格子裡的每一個點，bin-click 帶出那些資料
 * - 鍵盤：Tab 進圖後方向鍵移到那個方向最近的格子、Home 跳到最密的一格、Enter 選取、Esc 取消
 * - radius-adjustable 用 − / + 調格子大小；core-switchable 圈出涵蓋 50% / 80% / 95% 點的最密格子
 * - brushable 在圖上拖曳框選一塊（鍵盤 Shift + 方向鍵），列出點數、平均與相關係數；show-regression 畫迴歸線
 * - 色階預設用 sqrt：少數很密的格子不會把其他格子都壓成淡色（count-scale 可改 linear / log）
 */
export interface HexbinReference {
    axis: 'x' | 'y';
    value: number;
    label?: string;
    color?: string;
}
export interface HexbinBinEvent {
    key: string;
    count: number;
    /** 佔全部有效點的比例（0～1） */
    share: number;
    /** 格子中心（資料單位） */
    x: number;
    y: number;
    /** 這格裡的點的範圍與平均（資料單位） */
    xRange: [number, number];
    yRange: [number, number];
    xMean: number;
    yMean: number;
    items: Record<string, any>[];
}
export type HexbinCountScale = 'sqrt' | 'linear' | 'log';
export interface HexbinChartProps {
    data: Record<string, any>[];
    xField?: string;
    yField?: string;
    /** 六角形半徑（px）；越小格子越細（v-model:radius） */
    radius?: number;
    /** 顯示 − / + 調整格子大小（鍵盤 − / + 也可以） */
    radiusAdjustable?: boolean;
    /** 圈出涵蓋多少比例的點的最密格子（0～1，v-model:core） */
    core?: number | null;
    /** 顯示涵蓋範圍的切換 */
    coreSwitchable?: boolean;
    /** 切換用的比例 */
    coreLevels?: number[];
    /** 可在圖上拖曳框選 */
    brushable?: boolean;
    /** 框選範圍（資料單位，v-model:brush）；需要 brushable */
    brush?: BrushRange | null;
    /** 畫迴歸線並列出相關係數 */
    showRegression?: boolean;
    xDomain?: [number, number] | null;
    yDomain?: [number, number] | null;
    xLabel?: string;
    yLabel?: string;
    xUnit?: string;
    yUnit?: string;
    /** 規格線、目標線 */
    referenceLines?: HexbinReference[];
    /** 點數 → 顏色的刻度 */
    countScale?: HexbinCountScale;
    /** 自訂色階 [最淡, 最深]（具體顏色）；不給時用主色深淺 */
    colorRange?: [string, string] | null;
    /** 少於這個點數的格子不畫（仍算進總數） */
    minCount?: number;
    /** 選取的格子（v-model:selected-bin） */
    selectedBin?: string | null;
    /** 選取後畫出格子裡的點（超過 300 點不畫） */
    showSelectedPoints?: boolean;
    showLegend?: boolean;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    valueFormat?: ((value: number, axis: 'x' | 'y') => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setRadius(v: number): void;
declare function setCore(v: number | null): void;
declare function setBrush(b: BrushRange | null): void;
declare var __VLS_1: {
    tooltipData: HexbinBinEvent;
    tooltipVisible: true;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<HexbinChartProps, {
    /** 所有畫出來的格子（依點數由多到少），含格子裡的資料 */
    bins: () => HexbinBinEvent[];
    /** 選取的格子裡的資料 */
    selectedItems: () => Record<string, any>[];
    /** 六角格的橫向、縱向間距（px） */
    geometry: () => {
        dx: number;
        dy: number;
    };
    /** 改格子半徑（4～40 px） */
    setRadius: typeof setRadius;
    /** 圈出涵蓋多少比例的點；null 取消 */
    setCore: typeof setCore;
    /** 涵蓋範圍的格子、點數與比例 */
    coreArea: () => HexCore | null;
    /** 指定框選範圍；null 取消 */
    setBrush: typeof setBrush;
    /** 框選範圍內的資料 */
    brushedItems: () => Record<string, any>[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "bin-hover": (bin: HexbinBinEvent | null) => any;
    "bin-click": (bin: HexbinBinEvent) => any;
    "update:selectedBin": (key: string | null) => any;
    "update:radius": (radius: number) => any;
    "update:core": (core: number | null) => any;
    "update:brush": (range: BrushRange | null) => any;
}, string, import("vue").PublicProps, Readonly<HexbinChartProps> & Readonly<{
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onBin-hover"?: ((bin: HexbinBinEvent | null) => any) | undefined;
    "onBin-click"?: ((bin: HexbinBinEvent) => any) | undefined;
    "onUpdate:selectedBin"?: ((key: string | null) => any) | undefined;
    "onUpdate:radius"?: ((radius: number) => any) | undefined;
    "onUpdate:core"?: ((core: number | null) => any) | undefined;
    "onUpdate:brush"?: ((range: BrushRange | null) => any) | undefined;
}>, {
    title: string;
    width: number;
    height: number;
    emptyText: string;
    brush: BrushRange | null;
    autoResize: boolean;
    debounceDelay: number;
    xDomain: [number, number] | null;
    yDomain: [number, number] | null;
    valueFormat: ((value: number, axis: "x" | "y") => string) | null;
    enableTooltip: boolean;
    radius: number;
    xField: string;
    yField: string;
    colorRange: [string, string] | null;
    showLegend: boolean;
    xLabel: string;
    yLabel: string;
    xUnit: string;
    yUnit: string;
    brushable: boolean;
    minCount: number;
    referenceLines: HexbinReference[];
    radiusAdjustable: boolean;
    core: number | null;
    coreSwitchable: boolean;
    coreLevels: number[];
    showRegression: boolean;
    countScale: HexbinCountScale;
    selectedBin: string | null;
    showSelectedPoints: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
