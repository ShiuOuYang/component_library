/**
 * GaugeChart —— 儀表（單一數值對照目標或區間）
 *
 * - 填色代表目前落在哪個區間（例如未達標 / 注意 / 達標），軌道是同色的淡色
 * - 狀態一定同時顯示圖示與文字，不只靠顏色
 * - 外圈細環標出各區間的範圍；target 畫出目標刻度
 * - 用 viewBox 縮放：autoResize 時寬度跟著容器，高度依比例
 */
/** 區間；from 是前一個區間的 to（第一個從 min 開始） */
export interface GaugeBand {
    /** 區間上限（含） */
    to: number;
    /** 顏色；未指定時依 status，再沒有就用類別色第 1 號 */
    color?: string;
    /** 狀態文字（例如「達標」）；有給才會顯示 */
    label?: string;
    /** 狀態：決定預設顏色與圖示 */
    status?: 'good' | 'warning' | 'critical';
}
interface GaugeChartProps {
    /** 寬度（px）；高度依掃描角度自動算 */
    width?: number;
    /** 寬度跟著容器（高度依比例） */
    autoResize?: boolean;
    value: number | null;
    min?: number;
    max?: number;
    /** 由小到大的區間 */
    bands?: GaugeBand[] | null;
    /** 目標值（畫一條刻度） */
    target?: number | null;
    targetLabel?: string;
    /** 掃描角度（度）：180 是半圓，240 是常見的儀表 */
    sweep?: number;
    /** 弧的粗細（以 200 寬為基準） */
    thickness?: number;
    /** 數值下方的名稱（也是讀螢幕的名稱） */
    title?: string;
    /** 單位（接在數值後面，例如 %、pcs） */
    unit?: string;
    valueFormat?: ((value: number) => string) | null;
    showMinMax?: boolean;
    /** 外圈顯示各區間 */
    showBands?: boolean;
    /** 可拖曳目標刻度或用方向鍵調整（搭配 v-model:target） */
    draggableTarget?: boolean;
    /** 調整目標的步距；不給時為範圍的 1% */
    targetStep?: number | null;
    /** 前一次的數值：弧外畫小三角，數值下方顯示變化 */
    previous?: number | null;
    /** 目標文字後面加上與目標的差 */
    showGap?: boolean;
}
declare function setTarget(v: number): void;
declare const __VLS_export: import("vue").DefineComponent<GaugeChartProps, {
    /** 目前的目標值（拖曳中為即時值） */
    target: () => number | null;
    /** 用程式調整目標（對齊步距並送出 update:target） */
    setTarget: typeof setTarget;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    "chart-ready": (payload: {
        width: number;
        height: number;
    }) => any;
    "update:target": (value: number) => any;
}, string, import("vue").PublicProps, Readonly<GaugeChartProps> & Readonly<{
    "onChart-ready"?: ((payload: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:target"?: ((value: number) => any) | undefined;
}>, {
    target: number | null;
    title: string;
    min: number;
    max: number;
    unit: string;
    width: number;
    previous: number | null;
    autoResize: boolean;
    showMinMax: boolean;
    valueFormat: ((value: number) => string) | null;
    bands: GaugeBand[] | null;
    targetLabel: string;
    sweep: number;
    thickness: number;
    showBands: boolean;
    draggableTarget: boolean;
    targetStep: number | null;
    showGap: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
