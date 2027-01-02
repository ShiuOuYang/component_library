/**
 * ChptSevenSegment（CHPT 主題） - 七段顯示器
 *
 * 看板、儀表上的數字：溫度、計數、倒數、節拍、壓力值。像實體的 LED 儀表一樣，
 * 未點亮的段位淡淡顯示（`dim`），位數固定時數字跳動不會讓版面晃。
 * - `value` 可給數字或文字（'12:34'、'E-01'、'---'）；`digits` 固定位數靠右對齊，超出時顯示 '----'
 * - `decimals` 小數位數、`pad="zero"` 補 0；'.' 畫在前一格的小數點、':' 是冒號（`colonBlink` 每秒閃）
 * - `tone` 顏色（跟著主題）或 `color` 自訂色；`panel` 黑底面板（真的 LED 看板）；`blink` 整個閃（異常、超限）
 * - 元件是 role="img"，名稱是 label + 數值 + 單位（不唸補齊用的空白）；減少動態效果時不閃爍
 */
type SevenSegmentTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';
interface ChptSevenSegmentProps {
    /** 要顯示的數值或文字；null / NaN 顯示 '-' */
    value?: number | string | null;
    /** 固定位數（不含小數點與冒號） */
    digits?: number;
    /** 數字的小數位數 */
    decimals?: number;
    /** 左邊補空白或 0 */
    pad?: 'blank' | 'zero';
    /** 高度（px） */
    size?: number;
    tone?: SevenSegmentTone;
    /** 自訂顏色（CSS 色值），優先於 tone */
    color?: string;
    /** 顯示未點亮的段位 */
    dim?: boolean;
    /** 斜體（實體 LED 的樣子） */
    italic?: boolean;
    /** 黑底面板 */
    panel?: boolean;
    /** 整個閃爍 */
    blink?: boolean;
    /** 冒號每秒閃一次（時鐘） */
    colonBlink?: boolean;
    /** 單位（°C、pcs），顯示在右下 */
    unit?: string;
    /** 無障礙名稱的前綴（例如「爐溫」） */
    label?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptSevenSegmentProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptSevenSegmentProps> & Readonly<{}>, {
    value: number | string | null;
    label: string;
    digits: number;
    unit: string;
    size: number;
    color: string;
    blink: boolean;
    panel: boolean;
    pad: "blank" | "zero";
    decimals: number;
    italic: boolean;
    tone: SevenSegmentTone;
    dim: boolean;
    colonBlink: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
