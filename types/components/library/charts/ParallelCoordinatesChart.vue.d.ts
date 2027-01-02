import { type Brushes, type ParallelAxis, type ParallelRow } from './utils/parallel';
/**
 * ParallelCoordinatesChart —— 平行座標圖
 *
 * 用途：多參數的製程視窗 —— 哪些「溫度 + 速度 + 壓力」的組合良率高。每個參數一條垂直軸，每一筆資料是一條折線。
 *   - 在軸上拖曳框出範圍（可以好幾條軸一起框）：所有條件都符合的線保留顏色，其他變淡；v-model:brushes、select 事件
 *   - 拖動已框選的範圍可以平移；在軸上點一下（不拖）清除那條軸的框選
 *   - 拖曳軸名稱換位置（v-model:order）；相鄰的軸最好比較
 *   - colorBy：依某個欄位上色（數值用連續色階、文字用類別色）
 *   - outcome 指定結果欄位（良率）：框選後列出選到的與其他的平均差；windowFinder 一鍵框出結果最好那群的參數範圍
 *   - showBrushList 把每條軸的框選範圍列成標籤，可以單獨取消；reversible 連點兩下軸名稱（或 R 鍵）上下反轉
 *   - 線多於 canvasThreshold 時改畫在 Canvas
 *   - 鍵盤：Tab 到圖上，↑↓ 逐條看線（照這條軸上的高低，框選後只看符合的）、←→ 換一條軸、Enter 等同點擊；
 *     Tab 到軸名稱，←→ 換位置、↑↓ 調整框選的下緣（加 Shift 是上緣）、Delete 清除那條軸的框選
 */
interface ParallelChartProps {
    data: ParallelRow[];
    axes: ParallelAxis[];
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    /** 依這個欄位上色（數值：連續色階；文字：類別色） */
    colorBy?: string;
    colorLabel?: string;
    /** 連續色階的兩端（任何 CSS 顏色） */
    colorRange?: [string, string];
    /** v-model:brushes：每條軸的框選範圍（資料單位） */
    brushes?: Brushes;
    /** v-model:order：軸的順序（key） */
    order?: string[] | null;
    /** 結果欄位（良率、不良率）：框選後比較選到的與其他的平均 */
    outcome?: string;
    /** 結果越高越好；false 時越低越好，null 不分好壞 */
    higherIsBetter?: boolean | null;
    /** 顯示「框出結果最好的參數範圍」按鈕（需要 outcome） */
    windowFinder?: boolean;
    /** 取結果最好的多少比例（0～1） */
    windowShare?: number;
    /** 找範圍時只看這些軸（可以調整的參數）；空陣列時是結果以外的全部 */
    windowFields?: string[];
    /** 列出每條軸的框選範圍 */
    showBrushList?: boolean;
    /** 可以上下反轉軸 */
    reversible?: boolean;
    /** 反轉的軸（key，v-model:reversed）；null 時依 axes 的 reverse */
    reversed?: string[] | null;
    /** 提示裡的名稱欄位（批號） */
    labelKey?: string;
    lineOpacity?: number;
    canvasThreshold?: number;
    valueFormat?: ((v: number) => string) | null;
    emptyText?: string;
}
/** 框出結果最好那群的參數範圍；原本的框選會被取代 */
declare function findWindow(): void;
declare const __VLS_export: import("vue").DefineComponent<ParallelChartProps, {
    /** 清除所有框選 */
    clearBrushes: () => void;
    /** 設定某條軸的框選（null 清除） */
    setBrush: (key: string, range: [number, number] | null) => void;
    /** 框出結果最好那群的參數範圍（需要 outcome） */
    findWindow: typeof findWindow;
    /** 選到的與其他的結果比較（需要 outcome 與框選） */
    outcomeSummary: () => import(".").OutcomeComparison | null;
    /** 目前符合框選的資料 */
    selected: import("vue").ComputedRef<ParallelRow[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (rows: ParallelRow[]) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:brushes": (value: Brushes) => any;
    "update:order": (value: string[]) => any;
    "update:reversed": (keys: string[]) => any;
    "line-click": (row: ParallelRow) => any;
}, string, import("vue").PublicProps, Readonly<ParallelChartProps> & Readonly<{
    onSelect?: ((rows: ParallelRow[]) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:brushes"?: ((value: Brushes) => any) | undefined;
    "onUpdate:order"?: ((value: string[]) => any) | undefined;
    "onUpdate:reversed"?: ((keys: string[]) => any) | undefined;
    "onLine-click"?: ((row: ParallelRow) => any) | undefined;
}>, {
    title: string;
    width: number;
    height: number;
    order: string[] | null;
    labelKey: string;
    emptyText: string;
    reversed: string[] | null;
    higherIsBetter: boolean | null;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((v: number) => string) | null;
    colorRange: [string, string];
    canvasThreshold: number;
    colorBy: string;
    colorLabel: string;
    brushes: Brushes;
    outcome: string;
    windowFinder: boolean;
    windowShare: number;
    windowFields: string[];
    showBrushList: boolean;
    reversible: boolean;
    lineOpacity: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
