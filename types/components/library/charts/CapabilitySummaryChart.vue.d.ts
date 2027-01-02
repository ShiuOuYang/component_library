import { type CapabilityChar, type CapabilityIndexKind, type CapabilityLevel, type CapabilityRow } from './utils/capabilitySummary';
/**
 * CapabilitySummaryChart —— 多特性製程能力總覽
 *
 * 幾十個量測特性的 Cpk（或 Ppk）一次看完：每列一個特性，點是指標、橫線是信賴區間，空心菱形是另一個指標；
 * 底色依門檻（預設 1.0 / 1.33 / 1.67）分成不足 / 勉強 / 可接受 / 充足。預設能力最差的排最前面。點選一列看分布（CapabilityHistogram），並說明離「可接受」的門檻
 * 還差多少：把平均移到中心就夠，還是標準差要再降多少。點上方的等級或搜尋可以只看一部分特性，座標軸不變。
 */
export interface CapabilitySummaryChartProps {
    characteristics: CapabilityChar[];
    /** 主要指標（v-model:index） */
    index?: CapabilityIndexKind;
    /** 排序（v-model:sort） */
    sort?: 'worst' | 'name' | 'group';
    /** 分級門檻 [不足 / 勉強, 勉強 / 可接受, 可接受 / 充足] */
    thresholds?: [number, number, number];
    /** 信賴區間的信心水準 */
    confidence?: number;
    /** 同時畫出另一個指標（空心菱形） */
    showOther?: boolean;
    /** 只看這些等級（v-model:levels）；空陣列為全部 */
    levels?: CapabilityLevel[];
    /** 顯示搜尋框 */
    searchable?: boolean;
    /** 搜尋特性名稱、代號或分組（v-model:query），只留下符合的列 */
    query?: string;
    /** 點選的特性（v-model:selected） */
    selected?: string | null;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    emptyText?: string;
}
declare function setLevels(next: CapabilityLevel[]): void;
declare function clearFilter(): void;
declare const __VLS_export: import("vue").DefineComponent<CapabilitySummaryChartProps, {
    /** 每個特性的計算結果 */
    rows: () => CapabilityRow[];
    /** 各等級的數量 */
    counts: () => Record<CapabilityLevel, number>;
    /** 只看這些等級；空陣列為全部 */
    setLevels: typeof setLevels;
    /** 清除等級篩選與搜尋 */
    clearFilter: typeof clearFilter;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (id: string | null) => any;
    "update:index": (v: CapabilityIndexKind) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:sort": (v: "name" | "group" | "worst") => any;
    "update:levels": (levels: CapabilityLevel[]) => any;
    "update:query": (query: string) => any;
}, string, import("vue").PublicProps, Readonly<CapabilitySummaryChartProps> & Readonly<{
    "onUpdate:selected"?: ((id: string | null) => any) | undefined;
    "onUpdate:index"?: ((v: CapabilityIndexKind) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:sort"?: ((v: "name" | "group" | "worst") => any) | undefined;
    "onUpdate:levels"?: ((levels: CapabilityLevel[]) => any) | undefined;
    "onUpdate:query"?: ((query: string) => any) | undefined;
}>, {
    title: string;
    sort: "worst" | "name" | "group";
    selected: string | null;
    width: number;
    emptyText: string;
    searchable: boolean;
    query: string;
    index: CapabilityIndexKind;
    levels: CapabilityLevel[];
    autoResize: boolean;
    debounceDelay: number;
    thresholds: [number, number, number];
    confidence: number;
    showOther: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
