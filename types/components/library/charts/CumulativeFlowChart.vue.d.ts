import { type CfdPoint, type CfdRangeSummary, type CfdSnapshot } from './utils/cumulativeFlow';
/**
 * CumulativeFlowChart —— 累積流量圖（CFD）
 *
 * 每天各階段的件數疊成帶狀，完成在最下面。兩條邊界的垂直距離是在製（WIP），水平距離是交期；
 * 某條帶狀越來越寬，代表那一站的進來比出去快——就是瓶頸。上方摘要是平均 WIP、產出率、利特爾法則估算的交期與瓶頸階段。
 *
 * 互動：拖曳（或 Shift + ←→）選取一段期間，下方列出那段期間的新進、完成、WIP 變化、產出率與瓶頸（v-model:range）；
 * 點一下（或 Enter）選定某一天（v-model:selected）；點圖例釘選一個階段；提示框附上各階段與前一天的差異。
 */
export interface CumulativeFlowChartProps {
    /** 每天的快照：{ date, counts: { 階段: 件數 } }；完成階段是累計數 */
    data: CfdSnapshot[];
    /** 階段，依流程順序（最後一個是完成） */
    stages: string[];
    /** 起算階段（承諾點）：WIP 與交期從這裡開始算；不給時三個階段以上跳過第一個（待辦） */
    startStage?: string | null;
    /** 件數單位 */
    unit?: string;
    /** 各階段顏色（依 stages 順序） */
    stageColors?: string[];
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    emptyText?: string;
    /** 選取的期間 [起, 迄]（日期字串，與 data 的 date 相同；v-model:range） */
    range?: [string, string] | null;
    /** 選定的日期（v-model:selected） */
    selected?: string | null;
}
declare const __VLS_export: import("vue").DefineComponent<CumulativeFlowChartProps, {
    /** 每個時間點的累計、WIP 與交期 */
    points: () => CfdPoint[];
    /** 平均 WIP、產出率、交期與瓶頸 */
    summary: () => import(".").CfdSummary;
    /** 選取期間的摘要（沒有選取時為 null） */
    range: () => CfdRangeSummary | null;
    /** 依日期選取期間；from 為 null 時清除 */
    selectRange: (from: string | null, to?: string) => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (point: CfdPoint) => any;
    "update:selected": (date: string | null) => any;
    "update:range": (range: [string, string] | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "range-select": (summary: CfdRangeSummary) => any;
}, string, import("vue").PublicProps, Readonly<CumulativeFlowChartProps> & Readonly<{
    onSelect?: ((point: CfdPoint) => any) | undefined;
    "onUpdate:selected"?: ((date: string | null) => any) | undefined;
    "onUpdate:range"?: ((range: [string, string] | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onRange-select"?: ((summary: CfdRangeSummary) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: string | null;
    width: number;
    height: number;
    range: [string, string] | null;
    emptyText: string;
    autoResize: boolean;
    debounceDelay: number;
    startStage: string | null;
    stageColors: string[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
