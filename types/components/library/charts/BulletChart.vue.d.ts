import type { GaugeBand } from './GaugeChart.vue';
/**
 * BulletChart —— 子彈圖（實際值 vs 目標 vs 區間）
 *
 * 一列一個指標：粗的底色是區間（差 / 普通 / 好），中間細長條是實際值，直線是目標。
 * 比儀表省空間，好幾個指標上下排在一起就能一眼比較 —— 各站稼動率、各線產出達成率、各機台 OEE。
 *
 * - 區間（bands）與 GaugeChart 相同格式；有 label 時在右側顯示狀態（圖示 + 文字，不只靠顏色）
 * - 實際值長條的顏色：區間有 status 時用狀態色，否則用主色
 * - previous：前期值畫一條淡色細線
 * - 每一列是 role="meter"，念出數值、目標與狀態；可點或可選取時改為按鈕（按鈕不能同時是 meter），
 *   數值、目標與狀態併入按鈕名稱
 * - 滑過或聚焦一列顯示提示框（數值、目標、達成率、狀態、與前期的差）；
 *   整張圖只有一個 Tab 停點，↑ ↓ / Home / End 逐列，Esc 關閉提示
 * - selectable：點列選取（v-model:selected-keys），選取的列加框、其他變淡
 * - sort：依達成率（實際 / 目標）排序，最差的排最上面一眼看到
 */
export interface BulletItem {
    key?: string | number;
    label: string;
    /** 第二行小字（例如單位、站別） */
    sublabel?: string;
    value: number | null;
    target?: number | null;
    /** 前期值（淡色細線） */
    previous?: number | null;
    min?: number;
    /** 軌道上限；不給時依數值、目標與區間自動取整 */
    max?: number;
    bands?: GaugeBand[] | null;
    unit?: string;
}
/** tooltip 插槽拿到的資料 */
export interface BulletTooltip {
    item: BulletItem;
    /** 實際 / 目標；沒有目標或數值時為 null */
    ofTarget: number | null;
    /** 實際 − 前期；沒有前期或數值時為 null */
    delta: number | null;
    band: GaugeBand | null;
}
interface BulletChartProps {
    items: BulletItem[];
    /** 所有列共用的區間（各列的 bands 優先） */
    bands?: GaugeBand[] | null;
    /** 所有列共用的上限（各列的 max 優先）；比較同一單位的指標時讓刻度一致 */
    max?: number | null;
    width?: number;
    autoResize?: boolean;
    title?: string;
    labelWidth?: number;
    barHeight?: number;
    rowGap?: number;
    valueFormat?: ((value: number) => string) | null;
    /** 滑過或聚焦一列時顯示提示框（tooltip 插槽不受影響） */
    enableTooltip?: boolean;
    /** 點列選取：單選或複選 */
    selectable?: 'none' | 'single' | 'multiple';
    /** 選取的列（key，沒給 key 時是位置；可 v-model:selected-keys） */
    selectedKeys?: string[];
    /** 依達成率排序：ratio-asc 最差在上、ratio-desc 最好在上；沒有目標的排最後 */
    sort?: 'none' | 'ratio-asc' | 'ratio-desc';
}
declare var __VLS_11: {
    tooltipData: BulletTooltip | null;
    tooltipVisible: true;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_11) => any;
};
declare const __VLS_base: import("vue").DefineComponent<BulletChartProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "item-click": (item: BulletItem) => any;
    "update:selectedKeys": (keys: string[]) => any;
    "item-hover": (item: BulletItem | null) => any;
}, string, import("vue").PublicProps, Readonly<BulletChartProps> & Readonly<{
    "onItem-click"?: ((item: BulletItem) => any) | undefined;
    "onUpdate:selectedKeys"?: ((keys: string[]) => any) | undefined;
    "onItem-hover"?: ((item: BulletItem | null) => any) | undefined;
}>, {
    title: string;
    max: number | null;
    sort: "none" | "ratio-asc" | "ratio-desc";
    width: number;
    labelWidth: number;
    selectable: "none" | "single" | "multiple";
    selectedKeys: string[];
    rowGap: number;
    autoResize: boolean;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    bands: GaugeBand[] | null;
    barHeight: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
