import { type WaffleDatum, type WaffleDirection, type WaffleItem } from './utils/waffle';
/**
 * WaffleChart —— 格子圖
 *
 * 一張 10 × 10 的格子 = 100%，每一類佔幾格就塗幾格。比圓餅圖容易數、小比例也看得清楚
 * （100 件裡 3 件報廢就是 3 格）。給 total 時代表目標：沒塗滿的格子是還沒達成的部分（例如當日產量 vs 目標）。
 *
 * - 格數用最大餘數法分配，總和剛好等於格數；有值但不到半格的類別至少給 1 格
 * - 圖例是按鈕：滑過或鍵盤 Tab 到一類時，格子裡只亮那一類、念出數值與比例；點擊（或 Enter）發 item-click
 * - 滑過格子顯示 tooltip；附隱藏的資料表給螢幕閱讀器
 * - 點格子或圖例選取類別（可複選，v-model:selected），顯示選取類別的合計與比例（例如報廢 + 重工共佔多少）
 * - 格子區可 Tab 聚焦：← → 逐類、Home / End、Enter 選取、Esc 依序清除
 */
export interface WaffleChartProps {
    data: WaffleDatum[];
    /** 目標總數；大於資料加總時，多出來的格子是「剩餘」 */
    total?: number | null;
    /** 剩餘那一類的名稱 */
    remainderLabel?: string;
    rows?: number;
    cols?: number;
    /** 填格順序：row 由左到右逐列、column 由上到下逐欄 */
    direction?: WaffleDirection;
    /** 格子區的邊長上限（px）；autoResize 時不超過容器寬度 */
    size?: number;
    cellGap?: number;
    cellRadius?: number;
    /** 圖例上方顯示第一類的比例（大字），適合「達成率」 */
    showHeadline?: boolean;
    /** 圖例放在格子下方（窄版面）；預設放在右側、放不下時自動換行 */
    legendBelow?: boolean;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    enableTooltip?: boolean;
    emptyText?: string;
    /** 選取的類別名稱（可複選；v-model:selected）；剩餘那一類不能選 */
    selected?: string[] | null;
    /** 點格子或圖例時切換選取；關閉後只發 item-click */
    selectable?: boolean;
}
declare var __VLS_1: {
    tooltipData: WaffleItem | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<WaffleChartProps, {
    /** 選取類別（名稱陣列；空陣列清除） */
    select: (labels: string[]) => void;
    /** 選取類別的合計（沒有選取時為 null） */
    selection: () => {
        items: WaffleItem[];
        value: number;
        share: number;
        cells: number;
    } | null;
    /** 各類的格數與比例（含剩餘） */
    items: () => WaffleItem[];
    /** 計算比例用的總數 */
    total: () => number;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (labels: string[]) => any;
    "item-click": (item: WaffleItem) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "item-hover": (item: WaffleItem | null) => any;
}, string, import("vue").PublicProps, Readonly<WaffleChartProps> & Readonly<{
    "onUpdate:selected"?: ((labels: string[]) => any) | undefined;
    "onItem-click"?: ((item: WaffleItem) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onItem-hover"?: ((item: WaffleItem | null) => any) | undefined;
}>, {
    title: string;
    rows: number;
    cols: number;
    unit: string;
    total: number | null;
    selected: string[] | null;
    size: number;
    width: number;
    emptyText: string;
    direction: WaffleDirection;
    selectable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    cellGap: number;
    remainderLabel: string;
    cellRadius: number;
    showHeadline: boolean;
    legendBelow: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
