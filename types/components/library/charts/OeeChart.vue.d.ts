import { OEE_WORLD_CLASS, type OeeImprovements, type OeeInput, type OeeLossKey } from './utils/oee';
/**
 * OeeChart —— OEE（設備綜合效率）損失瀑布
 *
 * 從計畫生產時間依序扣掉六大損失：設備故障、換線調整（稼動）→ 小停機、速度降低（性能）→ 啟動不良、製程不良（品質），
 * 剩下的就是有效時間。上方列出 OEE = 稼動率 × 性能稼動率 × 良率，並與世界級水準（85%）比較；
 * 多台設備時下方並排比較，點一台看它的瀑布圖。
 */
export interface OeeChartProps {
    /** 設備 / 產線 / 班別（每筆一個瀑布圖） */
    items: OeeInput[];
    /** 目前顯示的 id（v-model:selected；不給時顯示第一筆） */
    selected?: string | null;
    /** 時間單位的顯示文字（預設「分」） */
    unit?: string;
    /** 目標值；false 不比較。預設世界級水準：OEE 85%、稼動率 90%、性能 95%、良率 99.9% */
    benchmark?: Partial<typeof OEE_WORLD_CLASS> | false;
    width?: number;
    /** 瀑布圖高度 */
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    valueFormat?: ((v: number) => string) | null;
    emptyText?: string;
    /** 改善模擬：各項損失減少的比例（v-model:improvements；0.25 = 減少 25%），切換設備時沿用 */
    improvements?: OeeImprovements;
    /** 點損失長條（或鍵盤 Enter）打開改善模擬面板 */
    simulatable?: boolean;
}
/** 設定某項損失要減少的比例；0 代表不改善 */
declare function simulate(k: OeeLossKey, fraction: number): void;
declare function clearImprovements(): void;
declare const __VLS_export: import("vue").DefineComponent<OeeChartProps, {
    /** 目前設備的計算結果 */
    result: () => import("./index.js").OeeResult | null;
    /** 模擬某項損失減少的比例（0～1） */
    simulate: typeof simulate;
    /** 清除所有改善模擬 */
    clearImprovements: typeof clearImprovements;
    /** 目前設備的模擬結果（含改善前後與差值） */
    simulation: () => import("./index.js").OeeSimulation | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (item: OeeInput) => any;
    "update:selected": (id: string | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:improvements": (improvements: Partial<Record<"setup" | "breakdown" | "minorStops" | "reducedSpeed" | "startupRejects" | "productionRejects", number>>) => any;
}, string, import("vue").PublicProps, Readonly<OeeChartProps> & Readonly<{
    onSelect?: ((item: OeeInput) => any) | undefined;
    "onUpdate:selected"?: ((id: string | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:improvements"?: ((improvements: Partial<Record<"setup" | "breakdown" | "minorStops" | "reducedSpeed" | "startupRejects" | "productionRejects", number>>) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: string | null;
    width: number;
    height: number;
    emptyText: string;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((v: number) => string) | null;
    benchmark: Partial<typeof OEE_WORLD_CLASS> | false;
    improvements: OeeImprovements;
    simulatable: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
