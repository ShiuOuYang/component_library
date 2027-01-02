import { type ContourGoal, type ContourModelKind } from './utils/contour';
/**
 * ContourPlot —— 回應曲面等高線圖
 *
 * 兩個因子（例如溫度、時間）對反應值（例如強度、良率）的二次模型，畫成等高線。
 * 標出範圍內的最佳點（最大、最小或最接近目標）、駐點，規格外的區域加上斜線；滑過或用方向鍵移動游標查看預測值。
 */
export interface ContourPlotProps {
    /** 每一列一次實驗 */
    data: Record<string, any>[];
    /** 橫軸因子欄位 */
    x: string;
    /** 縱軸因子欄位 */
    y: string;
    /** 反應值欄位 */
    response: string;
    /** 橫軸名稱；不給時用欄位名 */
    xLabel?: string;
    /** 縱軸名稱；不給時用欄位名 */
    yLabel?: string;
    /** 反應值名稱：寫在色階上方、提示框與念出來的文字裡 */
    responseLabel?: string;
    /** 最佳點的目標：最大、最小或最接近 target */
    goal?: ContourGoal;
    target?: number;
    /** 規格；規格外的區域加斜線 */
    spec?: {
        lower?: number | null;
        upper?: number | null;
    } | null;
    /** 等高線的層數（大約） */
    levels?: number;
    /** 模型（資料不足時自動退回較簡單的） */
    model?: ContourModelKind;
    /** 顯示範圍；不給時用資料的範圍 */
    xDomain?: [number, number] | null;
    yDomain?: [number, number] | null;
    showPoints?: boolean;
    width?: number;
    height?: number;
    autoResize?: boolean;
    debounceDelay?: number;
    title?: string;
    valueFormat?: ((v: number) => string) | null;
    emptyText?: string;
    /** v-model:pins：釘選的比較點（點一下或 Enter 釘選） */
    pins?: {
        x: number;
        y: number;
    }[] | null;
    /** 最多幾個釘選點（超過時移除最早的） */
    maxPins?: number;
    /** 可以釘選比較點 */
    pinnable?: boolean;
}
declare function clearPins(): void;
declare const __VLS_export: import("vue").DefineComponent<ContourPlotProps, {
    /** 釘選一個比較點 */
    pin: (x: number, y: number) => void;
    /** 各釘選點的預測值 */
    pins: () => import(".").ContourPinRow[];
    /** 清除釘選點 */
    clearPins: typeof clearPins;
    /** 原始單位的預測值（沒有模型時為 NaN） */
    predict: (x: number, y: number) => number;
    /** 擬合結果 */
    model: () => import(".").ContourModel | null;
    /** 範圍內的最佳點 */
    optimum: () => {
        x: number;
        y: number;
        z: number;
    } | null;
    /** 駐點 */
    stationary: () => {
        kind: import(".").StationaryKind;
        x: number;
        y: number;
        z: number;
    };
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    hover: (payload: {
        x: number;
        y: number;
        z: number;
    } | null) => any;
    "chart-resize": (size: {
        width: number;
        height: number;
    }) => any;
    "update:pins": (pins: {
        x: number;
        y: number;
    }[]) => any;
}, string, import("vue").PublicProps, Readonly<ContourPlotProps> & Readonly<{
    onHover?: ((payload: {
        x: number;
        y: number;
        z: number;
    } | null) => any) | undefined;
    "onChart-resize"?: ((size: {
        width: number;
        height: number;
    }) => any) | undefined;
    "onUpdate:pins"?: ((pins: {
        x: number;
        y: number;
    }[]) => any) | undefined;
}>, {
    target: number;
    title: string;
    width: number;
    height: number;
    model: ContourModelKind;
    emptyText: string;
    levels: number;
    pinnable: boolean;
    spec: {
        lower?: number | null;
        upper?: number | null;
    } | null;
    goal: ContourGoal;
    autoResize: boolean;
    debounceDelay: number;
    xDomain: [number, number] | null;
    yDomain: [number, number] | null;
    valueFormat: ((v: number) => string) | null;
    xLabel: string;
    yLabel: string;
    showPoints: boolean;
    responseLabel: string;
    pins: {
        x: number;
        y: number;
    }[] | null;
    maxPins: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
