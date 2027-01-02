import { type TornadoRow, type TornadoScenario, type TornadoSort } from './utils/tornado';
/**
 * TornadoChart —— 龍捲風圖（單因子敏感度分析）
 *
 * 每一列是一個輸入變數：把它單獨調到偏低、偏高（其他維持基準）時，結果落在哪裡。
 * 中間直線是基準結果，長條越長代表這個變數對結果影響越大；依擺幅由大到小排成上寬下窄的「龍捲風」。
 * 給 target（損益兩平、規格界限）時，標出單獨變動就可能讓結果越過目標的變數。
 * show-combined 加上全部變數同時變動的合併範圍；scenario-selectable 可挑幾個變數試算同時偏離的結果。
 */
export interface TornadoTooltip {
    row: TornadoRow;
}
export interface TornadoChartProps {
    /** 每列一個變數，例如 { name: '單價', low: 820, high: 1260, lowInput: 95, highInput: 105 } */
    data: Record<string, any>[];
    /** 基準結果（所有變數都在基準值時） */
    baseline: number;
    labelField?: string;
    /** 變數偏低時的結果 */
    lowField?: string;
    /** 變數偏高時的結果 */
    highField?: string;
    /** 變數偏低、偏高時的輸入值（顯示用） */
    lowInputField?: string;
    highInputField?: string;
    /** 目標值（損益兩平、規格）；null 時不畫 */
    target?: number | null;
    sort?: TornadoSort;
    /** 只顯示前幾項，其餘收合（0 為全部顯示） */
    limit?: number;
    /** 兩種輸入水準的名稱（圖例、提示） */
    lowLabel?: string;
    highLabel?: string;
    /** 選取的變數（資料列索引，v-model:selected） */
    selected?: number | null;
    /** 顯示全部變數同時變動的範圍（均方根合併與極端） */
    showCombined?: boolean;
    /** 可點選基準線左右側，試算多個變數同時偏離的結果 */
    scenarioSelectable?: boolean;
    /** 試算的內容：資料列索引 → 'low' | 'high'（v-model:scenario） */
    scenario?: TornadoScenario;
    /** [偏低顏色, 偏高顏色] */
    colors?: [string, string] | null;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setScenario(v: TornadoScenario): void;
declare var __VLS_1: {
    tooltipData: TornadoTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<TornadoChartProps, {
    /** 依擺幅排序後的列 */
    rows: () => TornadoRow[];
    /** 目前畫出來的列（收合時只有前幾項） */
    visibleRows: () => TornadoRow[];
    /** 全部變數同時變動的範圍 */
    combined: () => import("./index.js").TornadoCombined;
    /** 指定試算的內容；{} 清除 */
    setScenario: typeof setScenario;
    /** 試算結果；沒有試算時為 null */
    scenarioResult: () => number | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (index: number | null) => any;
    "row-click": (row: TornadoRow) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "row-hover": (row: TornadoRow | null) => any;
    "update:scenario": (scenario: TornadoScenario) => any;
}, string, import("vue").PublicProps, Readonly<TornadoChartProps> & Readonly<{
    "onUpdate:selected"?: ((index: number | null) => any) | undefined;
    "onRow-click"?: ((row: TornadoRow) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onRow-hover"?: ((row: TornadoRow | null) => any) | undefined;
    "onUpdate:scenario"?: ((scenario: TornadoScenario) => any) | undefined;
}>, {
    target: number | null;
    title: string;
    unit: string;
    sort: TornadoSort;
    selected: number | null;
    width: number;
    emptyText: string;
    limit: number;
    autoResize: boolean;
    debounceDelay: number;
    labelField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    colors: [string, string] | null;
    highField: string;
    lowField: string;
    lowInputField: string;
    highInputField: string;
    lowLabel: string;
    highLabel: string;
    showCombined: boolean;
    scenarioSelectable: boolean;
    scenario: TornadoScenario;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
