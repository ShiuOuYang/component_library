/**
 * ChptSpecGauge（CHPT 主題） - 規格量表
 *
 * 量測輸入、檢驗畫面：一眼看出這個值落在規格的哪裡。
 * 綠色是規格內、黃色是接近界限（`warnBand`）、紅色是規格外；指針依判定變色，超出顯示範圍時貼在邊上。
 * 雙邊（LSL ~ USL）、單邊（拉力 ≥ 50）都可以；有目標值時畫出目標線。
 * 判定邏輯在 `specStatus()`，送出前的檢查用同一個函式。
 */
interface ChptSpecGaugeProps {
    /** 量測值；null 表示尚未量測 */
    value?: number | null;
    /** 規格下限 */
    lsl?: number | null;
    /** 規格上限 */
    usl?: number | null;
    /** 目標值 */
    target?: number | null;
    /** 界限內側多寬算「接近界限」（公差的比例）；0 不判定 */
    warnBand?: number;
    /** 數值的小數位數；不給時照原樣顯示 */
    decimals?: number;
    unit?: string;
    /** 名稱（例如「外徑」），顯示在左上並放進無障礙名稱 */
    label?: string;
    /** 右上顯示數值與判定 */
    showValue?: boolean;
    /** 下方顯示 LSL / 目標 / USL */
    showLimits?: boolean;
    size?: 'sm' | 'md' | 'lg';
}
declare const __VLS_export: import("vue").DefineComponent<ChptSpecGaugeProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptSpecGaugeProps> & Readonly<{}>, {
    value: number | null;
    target: number | null;
    label: string;
    unit: string;
    size: "sm" | "md" | "lg";
    decimals: number;
    showValue: boolean;
    lsl: number | null;
    usl: number | null;
    warnBand: number;
    showLimits: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
