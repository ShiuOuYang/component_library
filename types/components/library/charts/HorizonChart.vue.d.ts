import { type HorizonRangeSummary, type HorizonRow, type HorizonSeriesInput, type HorizonSort, type HorizonTime } from './utils/horizon';
import type { XDomain } from './types/chart.types';
/**
 * HorizonChart —— 地平線圖（大量時間序列）
 *
 * 用途：幾十個感測器 / 機台的趨勢放在同一張圖比較 —— 每條只佔一列（約 28px），數值減掉基準線（0、平均或設定值）後，
 * 高於基準的一種顏色、低於基準的另一種顏色，切成幾層摺疊、越深代表偏離越多。哪台什麼時候偏高、偏低一眼看出。
 *
 * - 十字線：滑過時所有列對齊同一時間、右側列出該時間的值；可用 useChartSync 跟其他圖表同步（crosshair / crosshairValue）
 * - scale：每列各自比例（看每條的形狀）或共用比例（比較誰偏離最多）；sort 依最大偏離 / 平均 / 最新值 / 名稱排序
 * - 鍵盤：Tab 進入後 ←→ 移動時間、↑↓ 換列、Home / End、Esc；附隱藏的統計表
 */
interface HorizonChartProps {
    series: HorizonSeriesInput[];
    width?: number;
    /** 每列高度（px） */
    rowHeight?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    /** 層數（每一邊） */
    bands?: number;
    /** 基準線：數字或每條用自己的平均；各序列的 baseline 優先 */
    baseline?: number | 'mean';
    /** 每列各自比例或共用比例 */
    scale?: 'row' | 'shared';
    sort?: HorizonSort;
    /** 高於 / 低於基準線的顏色 */
    positiveColor?: string;
    negativeColor?: string;
    /** 顯示的時間範圍（可跟 useChartSync 的 xDomain 同步） */
    xDomain?: XDomain | null;
    /** 十字線 */
    crosshair?: boolean;
    /** 外部的十字線位置（useChartSync） */
    crosshairValue?: HorizonTime | null;
    /** 右側顯示十字線（或最新）時間的值 */
    showValues?: boolean;
    /** 預設單位（序列自己的 unit 優先） */
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    timeFormat?: ((t: Date) => string) | null;
    emptyText?: string;
    /** 框選的期間（v-model:range）；拖曳或 Shift + ←→ 設定 */
    range?: [HorizonTime, HorizonTime] | null;
    /** 拖曳框選期間 */
    enableRangeSelect?: boolean;
    /** 釘選的序列名稱（v-model:selected）；點一列或 Enter 切換 */
    selected?: string[];
    /** 釘選的列移到最上面 */
    pinSelected?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<HorizonChartProps, {
    /** 排序後的列（含基準線與統計） */
    rows: () => HorizonRow[];
    /** 框選期間的摘要（沒有時為 null） */
    range: () => HorizonRangeSummary | null;
    /** 用程式框選期間；from 為 null 時清除 */
    selectRange: (from: HorizonTime | null, to?: HorizonTime) => void;
    /** 用程式設定釘選的列 */
    select: (names: string[]) => void;
    /** 目前釘選的序列名稱 */
    selection: () => string[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (names: string[]) => any;
    "update:range": (range: [Date, Date] | null) => any;
    "row-click": (row: HorizonRow) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "crosshair-move": (value: Date | null) => any;
    "range-select": (summary: HorizonRangeSummary) => any;
}, string, import("vue").PublicProps, Readonly<HorizonChartProps> & Readonly<{
    "onUpdate:selected"?: ((names: string[]) => any) | undefined;
    "onUpdate:range"?: ((range: [Date, Date] | null) => any) | undefined;
    "onRow-click"?: ((row: HorizonRow) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onCrosshair-move"?: ((value: Date | null) => any) | undefined;
    "onRange-select"?: ((summary: HorizonRangeSummary) => any) | undefined;
}>, {
    title: string;
    unit: string;
    sort: HorizonSort;
    selected: string[];
    width: number;
    range: [HorizonTime, HorizonTime] | null;
    scale: "row" | "shared";
    emptyText: string;
    rowHeight: number;
    crosshair: boolean;
    timeFormat: ((t: Date) => string) | null;
    baseline: number | "mean";
    autoResize: boolean;
    debounceDelay: number;
    xDomain: XDomain | null;
    valueFormat: ((value: number) => string) | null;
    crosshairValue: HorizonTime | null;
    bands: number;
    showValues: boolean;
    positiveColor: string;
    negativeColor: string;
    enableRangeSelect: boolean;
    pinSelected: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
