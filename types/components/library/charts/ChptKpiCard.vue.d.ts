import { type KpiPace, type KpiStreak } from './utils/kpi';
import type { TimeInput } from '../shared/relativeTime';
/**
 * ChptKpiCard（CHPT 主題） - KPI 卡片
 *
 * 儀表板最上面那一排：數字 + 與前期比較 + 趨勢線 + 是否達標。
 * 組合 ChptStatistic 與 SparklineChart，把每張卡片都要自己湊的部分做好：
 *   - 給 previous 就自動算出變化（百分比或差值），不必自己算 delta
 *   - 給 target（與 thresholds）就判定達標 / 接近 / 未達標：左側色條 + 圖示 + 文字（不只靠顏色），
 *     目標同時畫成趨勢線上的參考線
 *   - 「好壞」跟著 higherIsBetter：不良率下降是好事，顯示綠色
 *   - clickable 時整張卡片是一顆按鈕（點了看明細），鍵盤可操作
 *   - comparisons：同時和上週、去年同期、計畫比，點一個看當時的數字
 *   - elapsed：期間還沒結束的累計值（今日產量）改用「到現在應該有多少」判定，並推估期末
 *   - trendSelectable：點趨勢線上的一期，和現在比
 */
export type KpiStatus = 'good' | 'warning' | 'critical';
/** 一個比較基準 */
export interface KpiComparison {
    key: string;
    /** 例如「較上週」「較計畫」 */
    label: string;
    /** 當時的數值；null 為沒有資料 */
    value: number | null;
}
export interface ChptKpiCardProps {
    title: string;
    value?: number | string | null;
    precision?: number;
    groupSeparator?: boolean;
    prefix?: string;
    suffix?: string;
    /** 數值越高越好（良率、產出）；不良率、停機時間這類請設 false */
    higherIsBetter?: boolean;
    size?: 'sm' | 'md';
    loading?: boolean;
    /** 前期數值：給了就自動算出 delta（delta 有給時以 delta 為準） */
    previous?: number | null;
    /** 自動計算的變化：percent（相對變化 %）或 absolute（差值，單位同數值） */
    deltaMode?: 'percent' | 'absolute';
    /** 直接指定變化量（不用 previous 計算） */
    delta?: number | null;
    /** 變化量的單位；不給時 percent 為 '%'、absolute 為 suffix */
    deltaSuffix?: string;
    deltaPrecision?: number;
    /** 比較基準的說明（例如「較上週」） */
    comparisonLabel?: string;
    /** 同時和好幾個基準比（上週、去年同期、計畫…）；給了就取代 previous 與 comparisonLabel */
    comparisons?: KpiComparison[];
    /** 選取的比較基準（v-model:comparison，KpiComparison 的 key）：寫出當時的數字，趨勢線的虛線也換成它 */
    comparison?: string | null;
    /** 目標值：顯示「目標 …」、畫在趨勢線上，並用來判定狀態 */
    target?: number | null;
    /**
     * 判定狀態的門檻 [接近, 達標]（以數值本身比較）。不給時只看 target：達到為達標、否則未達標。
     * higherIsBetter 為 false 時反過來：數值 ≤ 達標門檻為達標，≤ 接近門檻為接近
     */
    thresholds?: [number, number] | null;
    /** 直接指定狀態（優先於 target / thresholds）；null 不顯示狀態 */
    status?: KpiStatus | null;
    /** 目標的顯示格式；不給時用 precision、prefix、suffix */
    targetFormat?: ((value: number) => string) | null;
    /** 目標畫成趨勢線上的參考線 */
    showTargetLine?: boolean;
    /**
     * 期間已經過了多少（0–1）。給期間累計的數值用（今日產量、本月停機時數）：
     * 改用「目標 × 已過的比例」判定，並推估照這個速度期末會到多少
     */
    elapsed?: number | null;
    /** 進度差多少以內算「略微落後」（0.05 = 5%）；有 thresholds 時改用門檻 × 已過的比例 */
    paceTolerance?: number;
    /** 趨勢資料（數字陣列，或物件陣列配合 trendValueField / trendLabelField） */
    trend?: Array<number | null | Record<string, any>>;
    trendType?: 'line' | 'area' | 'bar';
    trendValueField?: string;
    trendLabelField?: string;
    /** 趨勢的讀螢幕說明（例如「近 12 週」）；畫面上不顯示 */
    trendLabel?: string;
    trendFormat?: ((value: number) => string) | null;
    /** 點趨勢線上的一期，寫出那一期的數字和現在差多少；可用鍵盤 ← → 逐期、Enter 選取 */
    trendSelectable?: boolean;
    /** 選取的那一期（v-model:trendIndex，trend 的索引） */
    trendIndex?: number | null;
    /** 寫出最近連續幾期達標（或未達標）；需要 trend 與 target / thresholds */
    showStreak?: boolean;
    /** 一期叫什麼（例如「週」），用在連續幾期；不給時為「期」 */
    trendUnit?: string;
    /** 資料更新時間：顯示「3 分鐘前更新」 */
    updatedAt?: TimeInput | null;
    /** 超過幾分鐘沒更新就提醒資料可能過時 */
    staleAfter?: number | null;
    /** 整張卡片可點（送出 click）；會變成一顆按鈕 */
    clickable?: boolean;
}
declare var __VLS_8: {}, __VLS_16: {}, __VLS_37: {};
type __VLS_Slots = {} & {
    title?: (props: typeof __VLS_8) => any;
} & {
    actions?: (props: typeof __VLS_16) => any;
} & {
    footer?: (props: typeof __VLS_37) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptKpiCardProps, {
    /** 目前的狀態（依 status / thresholds / target 判定） */
    status: import("vue").ComputedRef<KpiStatus | null>;
    /** 實際顯示的變化量（delta 或由 previous 算出；有 comparisons 時為選取的那一個） */
    delta: import("vue").ComputedRef<number | null>;
    /** 期間進度：{ expected, projected, status, settled }；沒有給 elapsed 時為 null */
    pace: import("vue").ComputedRef<KpiPace | null>;
    /** 最近連續幾期：{ hit, count }；沒開 showStreak 或不到 2 期時為 null */
    streak: import("vue").ComputedRef<KpiStreak | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    click: (event: MouseEvent) => any;
    "update:comparison": (key: string | null) => any;
    "update:trendIndex": (index: number | null) => any;
}, string, import("vue").PublicProps, Readonly<ChptKpiCardProps> & Readonly<{
    onClick?: ((event: MouseEvent) => any) | undefined;
    "onUpdate:comparison"?: ((key: string | null) => any) | undefined;
    "onUpdate:trendIndex"?: ((index: number | null) => any) | undefined;
}>, {
    value: number | string | null;
    target: number | null;
    status: KpiStatus | null;
    precision: number;
    loading: boolean;
    size: "sm" | "md";
    prefix: string;
    suffix: string;
    comparison: string | null;
    deltaMode: "percent" | "absolute";
    elapsed: number | null;
    clickable: boolean;
    delta: number | null;
    previous: number | null;
    updatedAt: TimeInput | null;
    staleAfter: number | null;
    groupSeparator: boolean;
    deltaSuffix: string;
    deltaPrecision: number;
    higherIsBetter: boolean;
    comparisonLabel: string;
    comparisons: KpiComparison[];
    thresholds: [number, number] | null;
    targetFormat: ((value: number) => string) | null;
    showTargetLine: boolean;
    paceTolerance: number;
    trend: Array<number | null | Record<string, any>>;
    trendType: "line" | "area" | "bar";
    trendValueField: string;
    trendLabelField: string;
    trendLabel: string;
    trendFormat: ((value: number) => string) | null;
    trendSelectable: boolean;
    trendIndex: number | null;
    showStreak: boolean;
    trendUnit: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
