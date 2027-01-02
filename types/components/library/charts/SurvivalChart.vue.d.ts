import { type SurvivalGroup } from './utils/survival';
/**
 * SurvivalChart —— 存活曲線（Kaplan–Meier）
 *
 * 每筆一個個體（設備、零件、批次）：觀察時間與結果（故障或還沒壞就結束觀察 = 設限）。
 * 曲線是「撐過 t 的比例」，能正確處理還沒壞的個體 —— 直接平均故障時間會低估壽命。比較不同供應商、機型、製程條件的壽命。
 *
 * - 階梯曲線加信賴帶（Greenwood 變異數、log-log 轉換）；設限畫成曲線上的短直線；50% 虛線標出中位壽命
 * - 兩組以上時標題列寫出 log-rank 檢定的 p 值
 * - 滑過顯示十字線與各組在該時間的存活比例、信賴區間、仍在觀察的數量；點一下固定時間線（v-model:probe-time）
 * - 點圖例強調一組（v-model:selected）；鍵盤 ← → 逐個事件時間、↑ ↓ 換組、Enter 固定時間線、Esc 依序關閉
 * - life-selectable：切換壽命水準（v-model:life-level），例如 B10 是 10% 已故障的時間
 * - show-at-risk：圖下列出各時間仍在觀察的數量，尾端數量少時曲線不可靠
 * - show-comparison：強調一組後，與其他各組比較平均壽命差與兩兩檢定
 * - 附隱藏的完整資料表給螢幕閱讀器
 */
/** 提示框的資料 */
export interface SurvivalTooltip {
    time: number;
    rows: Array<{
        key: string;
        color: string;
        survival: number;
        lower: number;
        upper: number;
        atRisk: number;
    }>;
}
export interface SurvivalChartProps {
    /** 每筆一個個體，例如 { unit: 'P-001', hours: 1840, failed: true, supplier: 'A' } */
    data: Record<string, any>[];
    timeField?: string;
    /** 事件欄位：true / 1 / 'failure' 等視為故障，其餘視為設限 */
    eventField?: string;
    /** 分組欄位；空字串時全部一組 */
    groupField?: string;
    /** 組的順序 */
    groups?: string[];
    /** 信賴水準 */
    confidence?: number;
    showConfidence?: boolean;
    /** 畫出設限的位置 */
    showCensored?: boolean;
    /** 虛線標出壽命水準（預設中位壽命） */
    showMedian?: boolean;
    /** 壽命水準：已故障的比例（v-model:life-level）；0.5 是中位壽命、0.1 是 B10 */
    lifeLevel?: number;
    /** 標題列顯示壽命水準切換 */
    lifeSelectable?: boolean;
    /** 可切換的壽命水準 */
    lifeLevels?: number[];
    /** 圖下列出各組仍在觀察的數量 */
    showAtRisk?: boolean;
    /** 強調一組後，與其他各組兩兩比較（要綁定 v-model:selected） */
    showComparison?: boolean;
    /** 強調的組（v-model:selected） */
    selected?: string | null;
    /** 固定的時間線（v-model:probe-time） */
    probeTime?: number | null;
    /** 時間軸範圍；不給時 0 到最長的觀察時間 */
    timeDomain?: [number, number] | null;
    colors?: string[] | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    /** 時間軸名稱 */
    timeLabel?: string;
    /** 時間單位（例如「小時」） */
    timeUnit?: string;
    timeFormat?: ((value: number) => string) | null;
    labelFormat?: ((label: string) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setLife(v: number): void;
declare var __VLS_1: {
    tooltipData: SurvivalTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<SurvivalChartProps, {
    /** 各組的 Kaplan–Meier 結果 */
    groups: () => SurvivalGroup[];
    /** log-rank 檢定（少於兩組時為 null） */
    logRank: () => {
        chi2: number;
        df: number;
        p: number;
    } | null;
    /** 切換壽命水準（已故障的比例） */
    setLifeLevel: typeof setLife;
    /** 強調的組與其他各組的比較；沒有時為 null */
    comparison: () => {
        tau: number;
        items: {
            color: string;
            text: string;
            key: string;
            diff: number;
            p: number | null;
        }[];
    } | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (key: string | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "group-click": (group: SurvivalGroup) => any;
    "time-hover": (time: number | null) => any;
    "update:probeTime": (time: number | null) => any;
    "update:lifeLevel": (level: number) => any;
}, string, import("vue").PublicProps, Readonly<SurvivalChartProps> & Readonly<{
    "onUpdate:selected"?: ((key: string | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onGroup-click"?: ((group: SurvivalGroup) => any) | undefined;
    "onTime-hover"?: ((time: number | null) => any) | undefined;
    "onUpdate:probeTime"?: ((time: number | null) => any) | undefined;
    "onUpdate:lifeLevel"?: ((level: number) => any) | undefined;
}>, {
    title: string;
    selected: string | null;
    width: number;
    height: number;
    emptyText: string;
    timeFormat: ((value: number) => string) | null;
    groups: string[];
    autoResize: boolean;
    debounceDelay: number;
    enableTooltip: boolean;
    colors: string[] | null;
    confidence: number;
    timeDomain: [number, number] | null;
    groupField: string;
    showMedian: boolean;
    showComparison: boolean;
    labelFormat: ((label: string) => string) | null;
    timeField: string;
    eventField: string;
    showConfidence: boolean;
    showCensored: boolean;
    lifeLevel: number;
    lifeSelectable: boolean;
    lifeLevels: number[];
    showAtRisk: boolean;
    probeTime: number | null;
    timeLabel: string;
    timeUnit: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
