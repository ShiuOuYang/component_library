import { type BeeswarmDatum, type BeeswarmGroup, type BeeswarmPoint, type BeeswarmRangeSummary } from './utils/beeswarm';
/**
 * BeeswarmChart —— 蜂群圖
 *
 * 每一筆量測畫成一個點：沿數值軸放在真正的位置，太近的點往兩側推開、不重疊。
 * 和直方圖、箱型圖不同的是每一筆都看得到 —— 適合幾十到幾百筆、需要追到個別樣本的資料
 * （各作業員的週期時間、各模穴的尺寸、各批的抽樣結果）。
 *
 * - 依 group 分成多列（或多欄）；每組畫中位數（粗線）與平均（菱形）
 * - lsl / usl / target 規格線；超出規格的點改用警示色並加外框，tooltip、統計表也寫出「低於下限 / 高於上限」
 * - 點太多放不下時自動把點縮小，仍放不下會提示改用直方圖或箱型圖
 * - 滑過點看 tooltip；滑過組名淡化其他組。鍵盤：Tab 進入後 ← → 在組內依數值移動、↑ ↓ 換組（停在數值最接近的點）、
 *   Home / End、Enter 等同點擊、Esc 關閉，按著 Shift 移動就選一段數值；有人聽 group-click 時再按 Tab 走到組名。
 *   附隱藏的統計表給螢幕閱讀器
 */
export interface BeeswarmChartProps {
    data: BeeswarmDatum[];
    /** 組的順序；不給時依資料第一次出現的順序 */
    groups?: string[];
    /** horizontal：組是列、數值軸在下方；vertical：組是欄、數值軸在左側 */
    orientation?: 'horizontal' | 'vertical';
    /** 點的半徑；點太多放不下時會自動縮小 */
    radius?: number;
    lsl?: number | null;
    usl?: number | null;
    target?: number | null;
    /** 每組畫中位數線 */
    showMedian?: boolean;
    /** 每組畫平均（菱形） */
    showMean?: boolean;
    /** 數值範圍；不給時依資料與規格線 */
    domain?: [number, number] | null;
    /** 每組帶子的寬度（horizontal 時是每列高度） */
    bandSize?: number;
    width?: number;
    /** 高度；0 = horizontal 依組數自動、vertical 為 320 */
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    /** 數值軸名稱 */
    valueLabel?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
    /** 已選的點（原始 data 的索引；v-model:selected）；點擊或 Enter 切換 */
    selected?: number[];
    /** 點擊時切換選取；false 時只觸發 point-click */
    selectable?: boolean;
    /** 框選的數值範圍（v-model:valueRange）；沿數值軸拖曳設定 */
    valueRange?: [number, number] | null;
    /** 沿數值軸拖曳框選範圍 */
    enableRangeSelect?: boolean;
}
declare var __VLS_1: {
    tooltipData: BeeswarmPoint | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<BeeswarmChartProps, {
    /** 分組後的資料（依數值排序，含統計） */
    groups: () => BeeswarmGroup[];
    /** 點的實際半徑與是否放不下 */
    layoutInfo: () => {
        radius: number;
        overflow: boolean;
    };
    /** 用程式設定選取（原始 data 的索引） */
    select: (indices: number[]) => void;
    /** 目前選取的點 */
    selection: () => BeeswarmPoint[];
    /** 框選範圍的摘要（沒有時為 null） */
    range: () => BeeswarmRangeSummary | null;
    /** 用程式框選數值範圍；lo 為 null 時清除 */
    selectRange: (lo: number | null, hi?: number) => false | void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (indices: number[]) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "point-hover": (point: BeeswarmPoint | null) => any;
    "point-click": (point: BeeswarmPoint) => any;
    "range-select": (summary: BeeswarmRangeSummary) => any;
    "group-click": (group: BeeswarmGroup) => any;
    "update:valueRange": (range: [number, number] | null) => any;
}, string, import("vue").PublicProps, Readonly<BeeswarmChartProps> & Readonly<{
    "onUpdate:selected"?: ((indices: number[]) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-hover"?: ((point: BeeswarmPoint | null) => any) | undefined;
    "onPoint-click"?: ((point: BeeswarmPoint) => any) | undefined;
    "onRange-select"?: ((summary: BeeswarmRangeSummary) => any) | undefined;
    "onGroup-click"?: ((group: BeeswarmGroup) => any) | undefined;
    "onUpdate:valueRange"?: ((range: [number, number] | null) => any) | undefined;
}>, {
    target: number | null;
    title: string;
    unit: string;
    selected: number[];
    width: number;
    height: number;
    emptyText: string;
    orientation: "horizontal" | "vertical";
    valueLabel: string;
    groups: string[];
    lsl: number | null;
    usl: number | null;
    selectable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    radius: number;
    domain: [number, number] | null;
    enableRangeSelect: boolean;
    showMean: boolean;
    showMedian: boolean;
    bandSize: number;
    valueRange: [number, number] | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
