import { type TernaryAxis, type TernaryPoint, type TernaryShares } from './utils/ternary';
/**
 * TernaryChart —— 三元圖
 *
 * 三個成分加起來是 100% 時，用等邊三角形裡的一個點表示一筆資料：越靠近哪個頂點，那個成分越多。
 * 適合看各機台的運轉 / 待機 / 停機時間比例、三種不良原因的佔比、配方三成分。
 *
 * - 可畫區域（某成分 ≥ 門檻，例如「運轉 ≥ 85%」），標題列顯示落在區域裡的點數
 * - 滑過一點：畫出三條讀數輔助線到刻度邊，提示框列出三個佔比與原始數值
 * - zone-selectable：點標題列的區域只看落在裡面的點，並列出各群組有幾點（v-model:zone）
 * - target：標出目標組成，列出最接近與最遠的點，滑過時寫出每個成分差多少
 * - show-path：同一群組依資料順序連起來，看組成隨時間往哪邊移動
 * - 圖例點擊隱藏 / 顯示群組（v-model:hidden-groups），滑過圖例強調該群組；可畫各群組平均
 * - 點一下選取（v-model:selected）；鍵盤：Tab 進入後方向鍵往該方向找最近的點、Home / End、Enter 選取、Esc 關閉
 * - 附隱藏的完整資料表給螢幕閱讀器
 */
export interface TernaryZoneDef {
    /** 哪個成分 */
    axis: TernaryAxis;
    /** 門檻（0–1）：該成分 ≥ 門檻的區域 */
    min: number;
    label?: string;
    /** 顏色語意：good 綠、warning 黃、critical 紅 */
    tone?: 'good' | 'warning' | 'critical';
}
export interface TernaryChartProps {
    /** 每筆一個點，例如 { machine: 'CNC-01', run: 620, idle: 80, down: 20 } */
    data: Record<string, any>[];
    aField?: string;
    bField?: string;
    cField?: string;
    /** 三個成分的名稱（頂點與提示框）；不給時用欄位名 */
    aLabel?: string;
    bLabel?: string;
    cLabel?: string;
    /** 點的名稱欄位 */
    labelField?: string;
    /** 群組欄位（依群組上色與篩選） */
    groupField?: string;
    /** 群組顏色 */
    groupColors?: Record<string, string>;
    /** 隱藏的群組（可 v-model:hidden-groups） */
    hiddenGroups?: string[];
    /** 區域 */
    zones?: TernaryZoneDef[];
    /** 可點標題列的區域篩選 */
    zoneSelectable?: boolean;
    /** 篩選的區域（zones 的索引，v-model:zone）；需要 zoneSelectable */
    zone?: number | null;
    /** 目標組成；可以是佔比或原始數值 */
    target?: TernaryShares | null;
    targetLabel?: string;
    /** 同一群組依資料順序連線 */
    showPath?: boolean;
    /** 格線間距（0–1） */
    gridStep?: number;
    /** 畫出各群組的平均組成 */
    showMeans?: boolean;
    pointRadius?: number;
    /** 選取的點（labelField 的值；可 v-model:selected） */
    selected?: string | null;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    /** 原始數值的單位 */
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    /** 佔比的小數位數 */
    percentDigits?: number;
    enableTooltip?: boolean;
    emptyText?: string;
}
declare function setZone(i: number | null): void;
declare var __VLS_9: {
    tooltipData: TernaryPoint | null;
    tooltipVisible: boolean;
};
type __VLS_Slots = {} & {
    tooltip?: (props: typeof __VLS_9) => any;
};
declare const __VLS_base: import("vue").DefineComponent<TernaryChartProps, {
    /** 換算成佔比後的點 */
    points: () => TernaryPoint[];
    /** 各群組的平均組成 */
    means: () => (TernaryShares & {
        group: string;
        count: number;
    })[];
    /** 篩選某個區域（zones 的索引）；null 取消 */
    setZone: typeof setZone;
    /** 依與目標的差距由近到遠 */
    nearest: () => {
        point: TernaryPoint;
        distance: number;
    }[];
    /** 各群組的路徑與頭尾差 */
    paths: () => import("./index.js").TernaryPath[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (label: string | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "point-hover": (point: TernaryPoint | null) => any;
    "point-click": (point: TernaryPoint) => any;
    "update:hiddenGroups": (groups: string[]) => any;
    "update:zone": (index: number | null) => any;
}, string, import("vue").PublicProps, Readonly<TernaryChartProps> & Readonly<{
    "onUpdate:selected"?: ((label: string | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPoint-hover"?: ((point: TernaryPoint | null) => any) | undefined;
    "onPoint-click"?: ((point: TernaryPoint) => any) | undefined;
    "onUpdate:hiddenGroups"?: ((groups: string[]) => any) | undefined;
    "onUpdate:zone"?: ((index: number | null) => any) | undefined;
}>, {
    target: TernaryShares | null;
    title: string;
    unit: string;
    selected: string | null;
    width: number;
    emptyText: string;
    zone: number | null;
    zones: TernaryZoneDef[];
    showPath: boolean;
    autoResize: boolean;
    debounceDelay: number;
    labelField: string;
    valueFormat: ((value: number) => string) | null;
    enableTooltip: boolean;
    pointRadius: number;
    targetLabel: string;
    groupColors: Record<string, string>;
    hiddenGroups: string[];
    percentDigits: number;
    groupField: string;
    aField: string;
    bField: string;
    cField: string;
    aLabel: string;
    bLabel: string;
    cLabel: string;
    zoneSelectable: boolean;
    gridStep: number;
    showMeans: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
