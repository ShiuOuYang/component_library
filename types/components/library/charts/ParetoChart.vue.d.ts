/**
 * ParetoChart —— 柏拉圖（簡易版，附統計資訊）；新程式建議用 EnterprisePareto
 */
/** 傳入的一筆資料 */
export interface ParetoInputItem {
    name: string;
    count: number;
}
/**
 * 圖表實際使用的一筆資料。
 *
 * ⚠️ 這裡的 cumulative 是「累積百分比」，不是累積數量
 *    （與 EnterprisePareto 的欄位語意不同）。這個形狀會透過
 *    update:paretoData 與 chartRendered 對外發出，屬於公開介面，
 *    因此轉型時原樣保留。
 */
export interface ParetoChartDatum {
    name: string;
    count: number;
    /** 該項佔總量的百分比 */
    percentage: number;
    /** 累積百分比（0–100） */
    cumulative: number;
}
/** 長條事件：資料加上它在圖上的位置（0 起算） */
export interface ParetoBarEvent extends ParetoChartDatum {
    index: number;
}
interface ParetoChartProps {
    /** 柏拉圖輸入數據 */
    paretoInputData?: ParetoInputItem[];
    /** 累積百分比閾值 (%)，超過此閾值的項目會併成一筆「其他」 */
    cumulativeThreshold?: number;
    /** 併起來的那一筆叫什麼，預設依語系（其他 / Other） */
    otherLabel?: string;
    /** 載入中：顯示 loadingText，不畫圖 */
    loading?: boolean;
    /** 圖表寬度 (0 為自動適應容器) */
    chartWidth?: number;
    /** 圖表高度 */
    chartHeight?: number;
    /** 是否顯示統計資訊 */
    showStatistics?: boolean;
    /** 載入中文字 */
    loadingText?: string;
    /** 空數據文字 */
    emptyText?: string;
    /** 統計標題 */
    statisticsTitle?: string;
    /** 數量標籤 */
    countLabel?: string;
    /** 類型標籤 */
    typeLabel?: string;
    /** 最大項目標籤 */
    maxLabel?: string;
    /** Y軸左側標籤 */
    yAxisLeftLabel?: string;
    /** Y軸右側標籤 */
    yAxisRightLabel?: string;
    /** 閾值線標籤 */
    thresholdLabel?: string;
    /** 顏色方案 */
    colorScheme?: string[];
    /** 選取的項目名稱（v-model:selected）；選取的長條加框、其他變淡 */
    selected?: string | null;
    /** 內建 tooltip（tooltip 插槽不受影響） */
    enableTooltip?: boolean;
}
/** 重畫；資料、大小、文字、顏色改變時會自己重畫，通常不必呼叫 */
declare function forceRerender(): Promise<void>;
/** 重新計算資料並重畫：資料不是響應式的、直接改內容時用 */
declare function updateParetoData(): Promise<void>;
declare var __VLS_1: {
    tooltipData: ParetoBarEvent;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ParetoChartProps, {
    forceRerender: typeof forceRerender;
    updateParetoData: typeof updateParetoData;
    paretoData: import("vue").ComputedRef<ParetoChartDatum[]>;
    /** 目前選取的項目名稱 */
    selected: () => string | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    error: (error: unknown) => any;
    "update:selected": (name: string | null) => any;
    "chart-rendered": (data: ParetoChartDatum[]) => any;
    "bar-click": (bar: ParetoBarEvent) => any;
    "bar-hover": (bar: ParetoBarEvent | null) => any;
    "update:paretoData": (data: ParetoChartDatum[]) => any;
}, string, import("vue").PublicProps, Readonly<ParetoChartProps> & Readonly<{
    onError?: ((error: unknown) => any) | undefined;
    "onUpdate:selected"?: ((name: string | null) => any) | undefined;
    "onChart-rendered"?: ((data: ParetoChartDatum[]) => any) | undefined;
    "onBar-click"?: ((bar: ParetoBarEvent) => any) | undefined;
    "onBar-hover"?: ((bar: ParetoBarEvent | null) => any) | undefined;
    "onUpdate:paretoData"?: ((data: ParetoChartDatum[]) => any) | undefined;
}>, {
    selected: string | null;
    loading: boolean;
    emptyText: string;
    loadingText: string;
    countLabel: string;
    typeLabel: string;
    colorScheme: string[];
    chartHeight: number;
    enableTooltip: boolean;
    chartWidth: number;
    otherLabel: string;
    yAxisLeftLabel: string;
    yAxisRightLabel: string;
    paretoInputData: ParetoInputItem[];
    cumulativeThreshold: number;
    showStatistics: boolean;
    statisticsTitle: string;
    maxLabel: string;
    thresholdLabel: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
