import { type UpsetCombo, type UpsetItemInput, type UpsetSet, type UpsetSetFilter, type UpsetSetInput, type UpsetSort } from './utils/upset';
/**
 * UpSetChart —— 集合交集圖
 *
 * 用途：哪些缺陷 / 警報 / 不良原因常常一起出現 —— 三個以上的集合用文氏圖畫不清楚，UpSet 把每一種組合排成一欄：
 * 上方長條是這個組合的數量，下方矩陣的實心點表示包含哪些集合；左側是每個集合的總數。
 *
 * - mode：exclusive 剛好是這幾個（加起來等於總數）、inclusive 至少有這幾個
 * - sort 依數量 / 組合大小 / 集合順序；minCount、degree 範圍、limit 篩選
 * - 滑過組合看數量與比例、滑過集合高亮包含它的組合；點一欄選取（v-model:selected），送出該組合的項目
 * - 鍵盤：Tab 進入後 ←→ 移動、Enter 選取、Esc 取消；附隱藏的資料表
 * - filterable：集合篩選（v-model:setFilter），每個集合切換必須包含 / 排除 / 不限，只留符合的組合並算出符合的項目數
 */
interface UpSetChartProps {
    /** 每個項目屬於哪些集合 */
    items?: UpsetItemInput[];
    /** 或：每個集合有哪些項目 */
    sets?: UpsetSetInput[];
    mode?: 'exclusive' | 'inclusive';
    sort?: UpsetSort;
    /** 集合（列）的順序：依大小或照輸入 */
    setOrder?: 'size' | 'input';
    /** 數量少於它的組合不顯示 */
    minCount?: number;
    minDegree?: number;
    maxDegree?: number;
    /** 最多顯示幾欄 */
    limit?: number;
    /** 顯示「不屬於任何集合」 */
    includeEmpty?: boolean;
    /** 選取的組合鍵（v-model:selected） */
    selected?: string | null;
    /** 顯示集合篩選列（點集合切換必須包含 / 排除 / 不限） */
    filterable?: boolean;
    /** 集合篩選（v-model:setFilter）：{ 集合名稱: 'include' | 'exclude' } */
    setFilter?: UpsetSetFilter;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    /** 上方長條區高度 */
    barHeight?: number;
    title?: string;
    /** 數量單位（例如「片」） */
    unit?: string;
    color?: string | null;
    valueFormat?: ((value: number) => string) | null;
    emptyText?: string;
}
/** 設定集合篩選；選取的組合不在畫面上時一併取消選取 */
declare function setSetFilter(f: UpsetSetFilter | null): void;
declare const __VLS_export: import("vue").DefineComponent<UpSetChartProps, {
    /** 目前顯示的組合（排序、篩選後） */
    combos: () => UpsetCombo[];
    /** 集合與大小 */
    sets: () => UpsetSet[];
    /** 選取組合的項目 */
    selectedItems: () => string[];
    /** 設定或清除集合篩選 */
    setSetFilter: typeof setSetFilter;
    /** 符合集合篩選的項目（沒有篩選時為空陣列） */
    filteredItems: () => string[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (key: string | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:setFilter": (filter: UpsetSetFilter) => any;
    "combo-click": (combo: UpsetCombo) => any;
    "set-click": (set: UpsetSet) => any;
}, string, import("vue").PublicProps, Readonly<UpSetChartProps> & Readonly<{
    "onUpdate:selected"?: ((key: string | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:setFilter"?: ((filter: UpsetSetFilter) => any) | undefined;
    "onCombo-click"?: ((combo: UpsetCombo) => any) | undefined;
    "onSet-click"?: ((set: UpsetSet) => any) | undefined;
}>, {
    title: string;
    items: UpsetItemInput[];
    unit: string;
    sort: UpsetSort;
    selected: string | null;
    color: string | null;
    width: number;
    mode: "exclusive" | "inclusive";
    filterable: boolean;
    emptyText: string;
    limit: number;
    setFilter: UpsetSetFilter;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    barHeight: number;
    sets: UpsetSetInput[];
    setOrder: "size" | "input";
    minCount: number;
    minDegree: number;
    maxDegree: number;
    includeEmpty: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
