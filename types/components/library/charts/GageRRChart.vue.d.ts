import { type GageCell, type GageResult, type GageRow } from './utils/gageRR';
/**
 * GageRRChart —— 量測系統分析圖（Gage R&R，交叉設計、ANOVA 法）
 *
 * 一次給出量測系統分析的六張標準圖與數值表：
 * ① 變異成分（% 貢獻度 / % 研究變異 / % 公差，10% 與 30% 參考線）
 * ② R 管制圖（依作業員）：點超出 UCL 代表該作業員量測不穩定
 * ③ X̄ 管制圖（依作業員）：大部分點要在界限「外」—— 代表量測能分辨零件
 * ④ 依零件：每個零件的所有量測值與平均
 * ⑤ 依作業員：盒鬚圖與平均（作業員之間的偏差）
 * ⑥ 作業員 × 零件交互作用：線不平行代表某些人量某些零件特別有偏差
 *
 * 判定：%GRR < 10% 可接受、10～30% 視用途而定、> 30% 不可接受；ndc ≥ 5。
 * 鍵盤：Tab 走到各張圖，←→ 逐一看（↑↓ 換作業員、看同一個零件）、Enter 等同點擊、Esc 清除標示。
 */
export type GagePanel = 'components' | 'range' | 'mean' | 'byPart' | 'byOperator' | 'interaction';
export interface GageRRChartProps {
    /** 量測資料：{ part, operator, value }，每位作業員對每個零件量 2 次以上 */
    data: GageRow[];
    /** 公差（USL − LSL），給了才算 %公差 */
    tolerance?: number | null;
    /** 研究變異倍數（6 或 5.15） */
    multiplier?: number;
    /** 交互作用 p 值大於它就併入誤差 */
    interactionAlpha?: number;
    /** 判定依據：auto = 有公差用 %公差，否則 %研究變異 */
    basis?: 'auto' | 'studyVar' | 'tolerance';
    /** 要顯示的圖與順序 */
    panels?: GagePanel[];
    /** 顯示變異成分與 ANOVA 表 */
    showTables?: boolean;
    /** 已選（標示）的作業員（v-model:selectedOperator） */
    selectedOperator?: string | null;
    /** 已選的零件（v-model:selectedPart）：各圖標示並顯示該零件的明細 */
    selectedPart?: string | null;
    width?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    /** 每張小圖的高度 */
    panelHeight?: number;
    title?: string;
    valueFormat?: ((value: number) => string) | null;
    emptyText?: string;
}
declare const __VLS_export: import("vue").DefineComponent<GageRRChartProps, {
    /** 完整的分析結果（變異成分、ANOVA、ndc、判定、管制界限）；資料有問題時為 null */
    result: () => GageResult | null;
    /** 資料問題：empty / parts / operators / trials / missing */
    error: () => import(".").GageError | null;
    /** 選取零件（null 清除） */
    selectPart: (pt: string | null) => void;
    /** 標示作業員（null 清除） */
    selectOperator: (op: string | null) => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "cell-click": (cell: GageCell) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "part-click": (part: string) => any;
    "update:selectedOperator": (operator: string | null) => any;
    "update:selectedPart": (part: string | null) => any;
}, string, import("vue").PublicProps, Readonly<GageRRChartProps> & Readonly<{
    "onCell-click"?: ((cell: GageCell) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onPart-click"?: ((part: string) => any) | undefined;
    "onUpdate:selectedOperator"?: ((operator: string | null) => any) | undefined;
    "onUpdate:selectedPart"?: ((part: string | null) => any) | undefined;
}>, {
    title: string;
    tolerance: number | null;
    width: number;
    emptyText: string;
    basis: "auto" | "studyVar" | "tolerance";
    panelHeight: number;
    autoResize: boolean;
    debounceDelay: number;
    valueFormat: ((value: number) => string) | null;
    panels: GagePanel[];
    multiplier: number;
    interactionAlpha: number;
    showTables: boolean;
    selectedOperator: string | null;
    selectedPart: string | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
