/**
 * 指標樹（KPI driver tree）的計算。
 *
 * 每個節點有實績（value）與目標（target）；上層的值可以由子節點依運算子組成：
 *   '+' 加總、'-' 第一個減其餘、'×' 相乘、'÷' 第一個除以其餘（例如 營收 = 單價 × 數量、良率 = 良品 ÷ 投入）。
 * 節點沒給 value（或 target）而子節點都有時，自動算出來（computed = true）。
 *
 * 差異 = 實績 − 目標；差異率 = 差異 ÷ |目標|。
 * 狀態：差異率在 ± tolerance 內是 neutral；朝有利方向（higherIsBetter 決定）超出是 good，反之 bad。沒有目標時是 none。
 */
export type MetricOp = '+' | '-' | '×' | '÷';
export type MetricStatus = 'good' | 'bad' | 'neutral' | 'none';
export interface MetricNode {
    id: string;
    label: string;
    value?: number | null;
    target?: number | null;
    unit?: string;
    /** 子節點怎麼組成這個節點 */
    op?: MetricOp;
    /** 越高越好（預設 true；成本、不良率等設 false） */
    higherIsBetter?: boolean;
    /** 補充說明（顯示在節點裡） */
    note?: string;
    children?: MetricNode[];
}
export interface ResolvedMetric {
    id: string;
    label: string;
    value: number | null;
    target: number | null;
    unit: string;
    op?: MetricOp;
    higherIsBetter: boolean;
    note?: string;
    variance: number | null;
    variancePct: number | null;
    status: MetricStatus;
    /** value 是由子節點算出來的 */
    computedValue: boolean;
    computedTarget: boolean;
    depth: number;
    children: ResolvedMetric[];
}
/** 依運算子組合子節點的值；有任一個缺值、或除以 0 時回傳 null */
export declare function combineMetric(op: MetricOp, values: (number | null)[]): number | null;
export declare function metricStatus(variancePct: number | null, higherIsBetter: boolean, tolerance: number): MetricStatus;
export declare function resolveMetricTree(node: MetricNode, tolerance?: number, depth?: number): ResolvedMetric;
/** 依目前展開狀態列出看得到的節點（深度優先，跟畫面由上到下的順序一致） */
export declare function visibleMetrics(root: ResolvedMetric, expanded: Set<string>): ResolvedMetric[];
/** 找出最不利的葉節點（差異率最差的 bad），用來提示「問題出在哪」 */
export declare function worstMetric(root: ResolvedMetric): ResolvedMetric | null;
/**
 * 套用模擬值（what-if）
 * @description 被覆寫的節點改用新值；上層依運算子把變化往上傳（乘除按比例、加減按差額，原本由子節點算出的直接重算），再重算差異率與狀態。
 */
export declare function simulateMetricTree(root: ResolvedMetric, overrides: Readonly<Record<string, number>>, tolerance?: number): ResolvedMetric;
