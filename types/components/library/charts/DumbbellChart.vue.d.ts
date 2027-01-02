import { type DumbbellDatum, type DumbbellDirection, type DumbbellRow, type DumbbellSort } from './utils/dumbbell';
/**
 * DumbbellChart —— 啞鈴圖 / 斜率圖
 *
 * 用途：每個項目「前 vs 後」—— 改善前後的不良率、上月與本月的產能、目標與實際、兩條線的同一指標。
 * 一列兩個點（空心 = 前、實心 = 後），中間的線就是變化；依 direction 判斷變好（綠 ▲）或變差（紅 ▼），
 * 右側列出變化量。mode = 'slope' 改成斜率圖：左右兩條軸，每個項目一條線，看排名與趨勢交錯。
 *
 * - sort 依變化量（改善最多的在上）、變化幅度、前值、後值或名稱排序
 * - 滑過 / 鍵盤焦點：tooltip 顯示前、後、變化量與百分比，其他列淡化
 * - 鍵盤：Tab 進入後 ↑↓ 移動、Home / End、Enter 等同點擊；附隱藏的資料表給螢幕閱讀器
 */
interface DumbbellChartProps {
    data: DumbbellDatum[];
    /** 圖例與斜率圖軸上的名稱 */
    beforeLabel?: string;
    afterLabel?: string;
    /** 越大越好 / 越小越好 / 不判斷好壞 */
    direction?: DumbbellDirection;
    /** 變化量的絕對值 ≤ 它視為持平 */
    tolerance?: number;
    sort?: DumbbellSort;
    /** 排序方向：true = 由大到小（change 為改善最多的在上） */
    sortDescending?: boolean;
    mode?: 'dumbbell' | 'slope';
    width?: number;
    /** 高度；0 = 依列數自動（啞鈴圖每列 rowHeight） */
    height?: number;
    rowHeight?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    /** 顯示數值 */
    showValues?: boolean;
    /** 右側變化欄：數值、百分比或不顯示（只用於啞鈴圖） */
    showChange?: 'value' | 'percent' | 'none';
    /** 參考線（例如目標值） */
    reference?: number | null;
    referenceLabel?: string;
    /** 數值範圍；不給時依資料（與參考線） */
    domain?: [number, number] | null;
    /** 範圍包含 0 */
    includeZero?: boolean;
    emptyText?: string;
    /** 已選的項目名稱（v-model:selected，可複選） */
    selected?: string[];
    /** 點擊或 Enter 時切換選取；false 時只觸發 item-click */
    selectable?: boolean;
    /** 只強調某一類（v-model:statusFilter）：改善 / 變差 / 持平 */
    statusFilter?: 'better' | 'worse' | 'same' | null;
}
declare const __VLS_export: import("vue").DefineComponent<DumbbellChartProps, {
    /** 排序後的列（含變化量與好壞） */
    rows: () => DumbbellRow[];
    /** 改善 / 變差 / 持平的數量與平均變化 */
    summary: () => import("./index.js").DumbbellSummary;
    /** 用程式設定選取（略過不存在的項目） */
    select: (labels: string[]) => void;
    /** 目前選取的列（依顯示順序） */
    selection: () => DumbbellRow[];
    /** 選取列的前後合計與變化（沒有選取時為 null） */
    selectionSummary: () => import("./index.js").DumbbellSelectionSummary | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (labels: string[]) => any;
    "item-click": (row: DumbbellRow) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:statusFilter": (status: "same" | "worse" | "better" | null) => any;
}, string, import("vue").PublicProps, Readonly<DumbbellChartProps> & Readonly<{
    "onUpdate:selected"?: ((labels: string[]) => any) | undefined;
    "onItem-click"?: ((row: DumbbellRow) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:statusFilter"?: ((status: "same" | "worse" | "better" | null) => any) | undefined;
}>, {
    title: string;
    unit: string;
    sort: DumbbellSort;
    selected: string[];
    tolerance: number;
    reference: number | null;
    width: number;
    height: number;
    mode: "dumbbell" | "slope";
    emptyText: string;
    rowHeight: number;
    direction: DumbbellDirection;
    statusFilter: "better" | "worse" | "same" | null;
    beforeLabel: string;
    afterLabel: string;
    selectable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    domain: [number, number] | null;
    showValues: boolean;
    sortDescending: boolean;
    showChange: "value" | "percent" | "none";
    referenceLabel: string;
    includeZero: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
