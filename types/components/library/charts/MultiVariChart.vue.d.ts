import { type MVPosition } from './utils/multiVari';
/**
 * MultiVariChart —— 多變異圖
 *
 * 把變異拆成兩到三層因子來看：例如「日期 → 機台 → 模穴」。最外層是並排的區塊、中間層是 x 位置、
 * 最內層在同一位置錯開並連成一條線；菱形是位置平均、虛線是區塊平均。
 * 一眼看出變異主要來自位置內（模穴之間）、位置間（機台之間）還是時間（日期之間），上方並列出各來源的平方和占比。
 */
export interface MultiVariChartProps {
    data: Record<string, any>[];
    /** 量測值欄位 */
    value?: string;
    /** 因子欄位，由外到內（1～3 個） */
    factors: string[];
    /** 因子的顯示名稱 */
    factorLabels?: Record<string, string>;
    levelOrder?: 'appearance' | 'natural';
    /** 畫出個別量測值 */
    showPoints?: boolean;
    /** 顯示變異來源占比 */
    showSummary?: boolean;
    lsl?: number | null;
    usl?: number | null;
    target?: number | null;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((v: number) => string) | null;
    emptyText?: string;
    /** 選取的位置（v-model:selected；水準以 / 串接，最多兩個，保留最後選的兩個） */
    selected?: string[] | null;
    /** 點位置或按 Enter 可選取比較 */
    selectable?: boolean;
    /** 標示的最內層水準（v-model:innerLevel） */
    innerLevel?: string | null;
    /** 顯示「全距最大」的位置捷徑 */
    showWidest?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<MultiVariChartProps, {
    /** 分組結果與各來源的平方和占比 */
    result: () => import("./index.js").MultiVariData;
    /** 用程式設定選取的位置（最多兩個，略過不存在的位置） */
    select: (ids: string[]) => void;
    /** 目前選取的位置（依選取順序） */
    selection: () => MVPosition[];
    /** 選兩個位置時的比較（b 為後選） */
    comparison: () => import("./index.js").MultiVariComparison | null;
    /** 標示某個最內層水準（null 取消） */
    pinInner: (level: string | null) => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (ids: string[]) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "position-click": (position: MVPosition) => any;
    "update:innerLevel": (level: string | null) => any;
}, string, import("vue").PublicProps, Readonly<MultiVariChartProps> & Readonly<{
    "onUpdate:selected"?: ((ids: string[]) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPosition-click"?: ((position: MVPosition) => any) | undefined;
    "onUpdate:innerLevel"?: ((level: string | null) => any) | undefined;
}>, {
    value: string;
    target: number | null;
    title: string;
    unit: string;
    selected: string[] | null;
    width: number;
    height: number;
    emptyText: string;
    showSummary: boolean;
    lsl: number | null;
    usl: number | null;
    selectable: boolean;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((v: number) => string) | null;
    factorLabels: Record<string, string>;
    levelOrder: "appearance" | "natural";
    showPoints: boolean;
    innerLevel: string | null;
    showWidest: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
