import { type MetricNode, type ResolvedMetric } from './utils/metricTree';
/**
 * MetricTreeChart —— 指標樹（KPI 拆解）
 *
 * 由左往右把一個指標拆成驅動因子：營收 = 單價 × 數量、OEE = 稼動率 × 性能 × 良率…。每個節點顯示實績、目標與差異率，
 * 左邊色條表示好 / 壞 / 持平（依 higherIsBetter 與容許範圍）；上層沒給值時由子節點依運算子算出來。
 * 差異最不利的葉節點會框起來並列在標題旁，直接指出「問題出在哪」。
 * 鍵盤照 WAI-ARIA tree：↑ ↓ 移動、→ 展開 / 進到第一個子節點、← 收合 / 回到上層、Home / End、Enter 選取並切換展開。
 */
export interface MetricTreeChartProps {
    data: MetricNode | null;
    /** 差異率在這個範圍內算持平（0.02 = ±2%） */
    tolerance?: number;
    /** 一開始展開到第幾層（0 = 只有根） */
    expandDepth?: number;
    /** 框出差異最不利的葉節點，並自動展開到它 */
    highlightWorst?: boolean;
    /** 數值格式（預設 4 位有效數字 + 單位） */
    valueFormat?: (v: number, node: ResolvedMetric) => string;
    title?: string;
    emptyText?: string;
    /** v-model:selected：選取的節點 id */
    selected?: string | null;
    /** v-model:overrides：模擬值（節點 id → 值）；上層依運算子重算 */
    overrides?: Record<string, number> | null;
    /** 選取節點時可輸入模擬值（what-if） */
    simulatable?: boolean;
}
declare function expandAll(): void;
declare function collapseAll(): void;
declare function clearOverrides(): void;
declare const __VLS_export: import("vue").DefineComponent<MetricTreeChartProps, {
    expandAll: typeof expandAll;
    collapseAll: typeof collapseAll;
    /** 計算後的整棵樹（有模擬值時已套用） */
    resolved: () => ResolvedMetric | null;
    /** 選取節點；null 取消 */
    select: (id: string | null) => void;
    /** 設定或清除（null）某個節點的模擬值 */
    simulate: (id: string, v: number | null) => void;
    /** 清除全部模擬值 */
    clearSimulation: typeof clearOverrides;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (node: ResolvedMetric) => any;
    toggle: (id: string, expanded: boolean) => any;
    "update:selected": (id: string | null) => any;
    "update:overrides": (overrides: Record<string, number>) => any;
}, string, import("vue").PublicProps, Readonly<MetricTreeChartProps> & Readonly<{
    onSelect?: ((node: ResolvedMetric) => any) | undefined;
    onToggle?: ((id: string, expanded: boolean) => any) | undefined;
    "onUpdate:selected"?: ((id: string | null) => any) | undefined;
    "onUpdate:overrides"?: ((overrides: Record<string, number>) => any) | undefined;
}>, {
    title: string;
    selected: string | null;
    tolerance: number;
    emptyText: string;
    expandDepth: number;
    valueFormat: (v: number, node: ResolvedMetric) => string;
    simulatable: boolean;
    highlightWorst: boolean;
    overrides: Record<string, number> | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
