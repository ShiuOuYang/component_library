/**
 * ChptSlider（CHPT 主題） - 滑桿
 *
 * 用途：在一個範圍內挑一個數值（門檻、透明度、音量這類「大概位置」比精確數字重要的值）。
 * 需要精確輸入時請用 ChptInputNumber，或兩者並用。
 *
 * 以原生 <input type="range"> 為基礎：方向鍵、PageUp/PageDown、Home/End、
 * 觸控拖曳與螢幕閱讀器都由瀏覽器處理，不需要自己重做一遍（自己畫的滑桿最常漏掉這些）。
 * 外觀全部走主題變數，深色模式自動翻轉。
 *
 * range：選一段區間（例如溫度上下限、價格區間），v-model 是 [下限, 上限]。
 * 兩個原生 range 疊在同一條軌道上（各自有鍵盤操作與 aria 名稱），把手不會交叉；
 * minGap 限制兩者至少差多少。點軌道時移動比較近的那一個把手。
 */
export interface SliderMark {
    value: number;
    label: string;
}
export type SliderValue = number | [number, number];
interface ChptSliderProps {
    /** v-model 值；range 時是 [下限, 上限] */
    modelValue?: SliderValue;
    /** 最小值 */
    min?: number;
    /** 最大值 */
    max?: number;
    /** 步長 */
    step?: number;
    /** 標籤 */
    label?: string;
    /** 是否在右上角顯示目前的值 */
    showValue?: boolean;
    /** 顯示值的格式（例如 v => `${v}%`）；也用於螢幕閱讀器的 aria-valuetext */
    formatter?: (value: number) => string;
    /** 刻度：陣列或 { 值: 標籤 } */
    marks?: SliderMark[] | Record<number, string>;
    /** 是否禁用 */
    disabled?: boolean;
    /** 是否全寬（預設 16rem） */
    fullWidth?: boolean;
    /** 區間模式：兩個把手，v-model 是 [下限, 上限] */
    range?: boolean;
    /** 區間模式下兩個把手至少相差多少 */
    minGap?: number;
}
declare const __VLS_export: import("vue").DefineComponent<ChptSliderProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: SliderValue) => any;
    "update:modelValue": (value: SliderValue) => any;
}, string, import("vue").PublicProps, Readonly<ChptSliderProps> & Readonly<{
    onChange?: ((value: SliderValue) => any) | undefined;
    "onUpdate:modelValue"?: ((value: SliderValue) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    min: number;
    max: number;
    step: number;
    fullWidth: boolean;
    range: boolean;
    modelValue: SliderValue;
    showValue: boolean;
    formatter: (value: number) => string;
    marks: SliderMark[] | Record<number, string>;
    minGap: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
