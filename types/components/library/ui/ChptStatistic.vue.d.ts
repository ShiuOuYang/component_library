/**
 * ChptStatistic（CHPT 主題） - 統計數值（KPI）
 *
 * 用途：儀表板上的關鍵數字 —— 良率、產出、不良數、稼動率 —— 以及它和前期相比的變化。
 *
 * 重點是「變化的好壞」不一定等於「升降」：良率上升是好事，不良率上升是壞事。
 * 用 higherIsBetter=false 讓「下降」顯示成綠色；只看箭頭方向配色的 KPI 卡片
 * 會把「不良率 +2%」畫成綠色，這是很常見也很危險的錯誤。
 */
interface ChptStatisticProps {
    /** 標題 */
    title?: string;
    /** 數值；字串原樣顯示（例如 'N/A'） */
    value?: number | string | null;
    /** 小數位數（四捨五入，遠離零） */
    precision?: number;
    /** 千分位分隔 */
    groupSeparator?: boolean;
    /** 前綴（例如 $） */
    prefix?: string;
    /** 後綴（例如 %、pcs） */
    suffix?: string;
    /** 與前期相比的變化量；null 表示不顯示 */
    delta?: number | null;
    /** 變化量的單位：'%'（百分點 / 百分比）或 ''（與數值同單位） */
    deltaSuffix?: string;
    /** 變化量的小數位數 */
    deltaPrecision?: number;
    /** 數值越高越好（良率、產出）；不良率、停機時間這類請設 false */
    higherIsBetter?: boolean;
    /** 補充說明（例如「較上週」） */
    description?: string;
    /** 數值的顏色 class（例如 text-danger）；預設跟主題文字色 */
    valueClass?: string;
    /** 尺寸 */
    size?: 'sm' | 'md' | 'lg';
    /** 載入中（顯示骨架） */
    loading?: boolean;
    /** 數值改變時從舊值滾動到新值（使用者設定減少動態效果時直接跳到新值） */
    animate?: boolean;
    /** 滾動時間（毫秒） */
    duration?: number;
}
declare var __VLS_1: {}, __VLS_3: {}, __VLS_5: {}, __VLS_13: {};
type __VLS_Slots = {} & {
    title?: (props: typeof __VLS_1) => any;
} & {
    prefix?: (props: typeof __VLS_3) => any;
} & {
    suffix?: (props: typeof __VLS_5) => any;
} & {
    footer?: (props: typeof __VLS_13) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptStatisticProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptStatisticProps> & Readonly<{}>, {
    value: number | string | null;
    title: string;
    animate: boolean;
    precision: number;
    loading: boolean;
    size: "sm" | "md" | "lg";
    prefix: string;
    suffix: string;
    description: string;
    duration: number;
    delta: number | null;
    valueClass: string;
    groupSeparator: boolean;
    deltaSuffix: string;
    deltaPrecision: number;
    higherIsBetter: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
