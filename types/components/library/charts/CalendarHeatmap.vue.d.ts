import { type CalendarCell, type CalendarDatum, type CalendarRangeSummary } from './utils/calendarHeatmap';
/**
 * CalendarHeatmap —— 日曆熱圖（每天一格，顏色深淺代表數值）
 *
 * 用途：看「哪幾天特別多 / 特別少」與週期性 —— 每日異常件數、停機分鐘、良率、出勤。
 * 一欄一週、一列一個星期幾，所以「每週一都特別多」這種規律一眼就看得出來，折線圖反而看不出來。
 *
 * - 分級：預設把最小～最大值等分成 5 級（同一個色系由淺到深）；可給 thresholds 指定門檻、colors 指定顏色
 * - 沒有資料的日子只畫外框（和「值是 0」的最淺色不同，深色模式也分得出來）；今天加粗外框
 * - 範圍比容器寬時可水平捲動，一開始捲到最右邊（最近的日子）
 * - 同一天有多筆時加總
 * - 鍵盤：Tab 進入後 ↑↓ 前後一天、←→ 前後一週、Home / End 第一天 / 最後一天、Enter 等同點擊；目前的格子以 aria-live 念出
 * - 區間選取：拖曳、Shift + 點擊或 Shift + 方向鍵選一段日子，點月份選整個月；圖下方顯示天數、合計、日均與最高（v-model:selected）
 * - 圖例的色塊可點：只亮出該級距的日子；tooltip 附「比前 7 天平均」的變化
 */
/** tooltip slot 的資料 */
export interface CalendarHeatmapTooltip {
    cell: CalendarCell;
    /** 前 7 天（不含當天）有資料日子的平均 */
    prevMean: number | null;
    /** 與前 7 天平均的變化比例（0.12 = +12%）；無法比較時為 null */
    change: number | null;
}
interface CalendarHeatmapProps {
    data: CalendarDatum[];
    /** 起始日；不給時取資料最早的一天 */
    start?: string | Date | null;
    /** 結束日；不給時取資料最晚的一天（都沒有時為今天往前 12 週） */
    end?: string | Date | null;
    /** 一週從星期幾開始：1 週一、0 週日 */
    weekStart?: 0 | 1;
    /** 格子大小（px） */
    cellSize?: number;
    /** 格子間距（px） */
    cellGap?: number;
    /** 分幾級（沒給 thresholds / colors 時） */
    levels?: number;
    /** 分級門檻（遞增）：值 < 第一個為最淺，>= 最後一個為最深；共 thresholds.length + 1 級 */
    thresholds?: number[] | null;
    /** 各級顏色（由少到多）；不給時用主色由淺到深 */
    colors?: string[] | null;
    /** 自動分級的範圍；不給時取資料的最小～最大值 */
    domain?: [number, number] | null;
    title?: string;
    /** 單位（tooltip 與念出的數值後面） */
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    showLegend?: boolean;
    showMonths?: boolean;
    showWeekdays?: boolean;
    /** 今天加外框 */
    markToday?: boolean;
    /** 已選的日期區間 ['YYYY-MM-DD', 'YYYY-MM-DD']（v-model:selected） */
    selected?: [string, string] | null;
    enableTooltip?: boolean;
}
declare var __VLS_1: {
    tooltipData: CalendarHeatmapTooltip | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<CalendarHeatmapProps, {
    /** 選取區間（'YYYY-MM-DD'；null 清除） */
    selectRange(start: string | null, end?: string): void;
    /** 目前選取區間的摘要；沒有選取時為 null */
    rangeSummary: () => CalendarRangeSummary | null;
    /** 把游標移到某一天（'YYYY-MM-DD'）；不在範圍內時不動，回傳是否成功 */
    focusDate(date: string): boolean;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (range: [string, string] | null) => any;
    "cell-click": (cell: {
        date: string;
        value: number | null;
    }) => any;
    "cell-hover": (cell: {
        date: string;
        value: number | null;
    } | null) => any;
    "range-select": (summary: CalendarRangeSummary | null) => any;
}, string, import("vue").PublicProps, Readonly<CalendarHeatmapProps> & Readonly<{
    "onUpdate:selected"?: ((range: [string, string] | null) => any) | undefined;
    "onCell-click"?: ((cell: {
        date: string;
        value: number | null;
    }) => any) | undefined;
    "onCell-hover"?: ((cell: {
        date: string;
        value: number | null;
    } | null) => any) | undefined;
    "onRange-select"?: ((summary: CalendarRangeSummary | null) => any) | undefined;
}>, {
    title: string;
    unit: string;
    selected: [string, string] | null;
    start: string | Date | null;
    end: string | Date | null;
    weekStart: 0 | 1;
    levels: number;
    cellSize: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    thresholds: number[] | null;
    domain: [number, number] | null;
    showLegend: boolean;
    cellGap: number;
    colors: string[] | null;
    showMonths: boolean;
    showWeekdays: boolean;
    markToday: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
