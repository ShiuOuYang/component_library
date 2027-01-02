import { type BlandAltmanMode, type BlandAltmanPoint, type BlandAltmanStatus } from './utils/blandAltman';
/**
 * BlandAltmanChart —— Bland–Altman 一致性分析圖
 *
 * 比較兩種量測方法（新舊量具、兩台設備、兩位檢驗員）量同一批樣品的結果是否可互換：
 * 橫軸是兩者平均、縱軸是差值（A − B）。
 *
 * - 實線是偏差（差值平均），紅色虛線是一致性界限（偏差 ± 1.96 SD）；淺色帶是各自的信賴區間
 * - 偏差的信賴區間不含 0 時標示系統性偏差；差值隨量測大小變化時標示比例偏差（可畫出迴歸線）
 * - acceptableLimit：工程上可接受的誤差（±），畫成綠色帶並算出落在裡面的比例
 * - mode="percent" 以平均的百分比表示差值（誤差隨大小放大時用）
 * - mode-switchable：標題列切換差值與百分比（v-model:mode）
 * - excludable：排除選取的樣品（v-model:excluded）重新計算，並與排除前對照；show-group-stats：各組分開列出偏差與界限
 * - 滑過看單一樣品，點一下選取（v-model:selected）；groupField 依分組上色，點圖例強調一組
 * - 鍵盤：Tab 進入後 ← → 依平均逐點、n / p 跳到界限外的點、Enter 選取、Esc 依序關提示、清選取
 */
export interface BlandAltmanTooltip {
    point: BlandAltmanPoint;
    status: BlandAltmanStatus;
    group: string;
}
export interface BlandAltmanChartProps {
    /** 每列一個樣品，例如 { part: 'S01', gaugeA: 10.12, gaugeB: 10.05 } */
    data: Record<string, any>[];
    aField?: string;
    bField?: string;
    /** 樣品名稱欄位；沒有時用序號 */
    labelField?: string;
    /** 分組上色（例如檢驗員、班別） */
    groupField?: string;
    /** A、B 的名稱（軸標題與提示） */
    aLabel?: string;
    bLabel?: string;
    /** 差值表示方式（v-model:mode） */
    mode?: BlandAltmanMode;
    /** 標題列顯示差值／百分比切換 */
    modeSwitchable?: boolean;
    /** 不列入計算的樣品（資料列索引，v-model:excluded） */
    excluded?: number[];
    /** 可排除選取的樣品 */
    excludable?: boolean;
    /** 列出各組自己的偏差與界限（需要 groupField） */
    showGroupStats?: boolean;
    /** 信賴水準（一致性界限的倍數與信賴區間） */
    confidence?: number;
    showConfidence?: boolean;
    /** 畫出差值對平均的迴歸線（看比例偏差） */
    showRegression?: boolean;
    /** 可接受誤差（±，與差值同單位）；null 不畫 */
    acceptableLimit?: number | null;
    /** 選取的樣品（資料列索引，v-model:selected） */
    selected?: number | null;
    colors?: string[] | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setMode(m: BlandAltmanMode): void;
declare function setExcluded(list: number[]): void;
declare var __VLS_1: {
    tooltipData: BlandAltmanTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<BlandAltmanChartProps, {
    /** 整理後的點 */
    points: () => BlandAltmanPoint[];
    /** 偏差、一致性界限、信賴區間與比例偏差（少於 2 點時為 null） */
    stats: () => import("./index.js").BlandAltmanStats | null;
    /** 切換差值表示方式 */
    setMode: typeof setMode;
    /** 指定不列入計算的樣品（資料列索引）；空陣列全部恢復 */
    setExcluded: typeof setExcluded;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (index: number | null) => any;
    "update:mode": (mode: BlandAltmanMode) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "point-hover": (point: BlandAltmanPoint | null) => any;
    "point-click": (point: BlandAltmanPoint) => any;
    "group-click": (group: string) => any;
    "update:excluded": (indexes: number[]) => any;
}, string, import("vue").PublicProps, Readonly<BlandAltmanChartProps> & Readonly<{
    "onUpdate:selected"?: ((index: number | null) => any) | undefined;
    "onUpdate:mode"?: ((mode: BlandAltmanMode) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-hover"?: ((point: BlandAltmanPoint | null) => any) | undefined;
    "onPoint-click"?: ((point: BlandAltmanPoint) => any) | undefined;
    "onGroup-click"?: ((group: string) => any) | undefined;
    "onUpdate:excluded"?: ((indexes: number[]) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: number | null;
    width: number;
    height: number;
    mode: BlandAltmanMode;
    emptyText: string;
    excluded: number[];
    autoResize: boolean;
    debounceDelay: number;
    labelField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    colors: string[] | null;
    confidence: number;
    groupField: string;
    showRegression: boolean;
    modeSwitchable: boolean;
    aField: string;
    bField: string;
    aLabel: string;
    bLabel: string;
    showConfidence: boolean;
    excludable: boolean;
    showGroupStats: boolean;
    acceptableLimit: number | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
