import { type RidgelineGroup, type RidgelineSeries, type RidgelineSort, type RidgelineSpec } from './utils/ridgeline';
import type { QuartileMethod } from './utils/boxPlot';
/**
 * RidgelineChart —— 山脊圖（多組分佈）
 *
 * 用途：比較很多組的分佈形狀 —— 各機台 / 各班 / 各批的量測值、每天的週期時間。每組一條核密度曲線，
 * 上下錯開並部分重疊，一眼看出哪組偏移、變寬、雙峰。給 spec（LSL / USL / 目標）時畫規格線，並標出每組規格外比例。
 *
 * - 曲線內：中位數（實線）與 Q1 / Q3（虛線）
 * - sort 依中位數、平均、標準差或名稱排序；normalize 決定每組各自放大到同高（看形狀）或共用比例（看集中程度）
 * - 滑過 / 鍵盤焦點：tooltip 顯示 n、平均 ± 標準差、中位數、Q1–Q3、範圍、規格外比例
 * - 鍵盤：Tab 進入後 ↑↓ 移動、Home / End、Enter 等同點擊；附隱藏的統計表給螢幕閱讀器
 * - 點擊（或 Enter）選取組，選兩組時列出平均、中位數、標準差與規格外比例的差異（v-model:selected）
 * - 滑過時有數值游標：每一組標出在該值以下的比例（像讀累積分布）
 */
interface RidgelineChartProps {
    series: RidgelineSeries[];
    width?: number;
    /** 高度；0 = 依組數自動 */
    height?: number;
    /** 每組佔的高度（px） */
    rowHeight?: number;
    /** 重疊程度：曲線最高可以伸進上面幾列（0 = 不重疊） */
    overlap?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    /** 頻寬：數字或經驗法則 */
    bandwidth?: number | 'silverman' | 'scott';
    /** 密度曲線的取樣點數 */
    resolution?: number;
    /** X 範圍；不給時依資料與規格 */
    domain?: [number, number] | null;
    sort?: RidgelineSort;
    sortDescending?: boolean;
    /** each：每組最高點同高（比形狀）；shared：共用比例（比集中程度） */
    normalize?: 'each' | 'shared';
    showQuartiles?: boolean;
    /** 規格：LSL、USL、目標 */
    spec?: RidgelineSpec | null;
    /** 所有組用同一個顏色（不給時依序用類別色） */
    color?: string | null;
    fillOpacity?: number;
    /** 四分位數算法 */
    quartileMethod?: QuartileMethod;
    emptyText?: string;
    /** 選取的組（名稱；最多兩組，選兩組時列出差異；v-model:selected） */
    selected?: string[] | null;
    /** 滑過時顯示數值游標與各組在該值以下的比例 */
    showValueCursor?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<RidgelineChartProps, {
    /** 排序後的各組（統計、頻寬、密度、規格外比例） */
    groups: () => RidgelineGroup[];
    /** 密度的取樣格點 */
    grid: () => number[];
    /** 選取兩組時的比較（否則為 null） */
    comparison: () => import("./index.js").RidgelineComparison | null;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:selected": (names: string[]) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "group-click": (group: RidgelineGroup) => any;
}, string, import("vue").PublicProps, Readonly<RidgelineChartProps> & Readonly<{
    "onUpdate:selected"?: ((names: string[]) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onGroup-click"?: ((group: RidgelineGroup) => any) | undefined;
}>, {
    title: string;
    unit: string;
    sort: RidgelineSort;
    overlap: number;
    selected: string[] | null;
    color: string | null;
    normalize: "each" | "shared";
    width: number;
    height: number;
    emptyText: string;
    rowHeight: number;
    spec: RidgelineSpec | null;
    resolution: number;
    fillOpacity: number;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    domain: [number, number] | null;
    bandwidth: number | "silverman" | "scott";
    sortDescending: boolean;
    showQuartiles: boolean;
    quartileMethod: QuartileMethod;
    showValueCursor: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
