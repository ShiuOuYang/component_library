/**
 * 圖表共用的文字工具：估算文字寬度、在色塊上挑看得清楚的文字色
 */
import { textWidth as estimateTextWidth } from '../../shared/textClip';
export { estimateTextWidth };
/**
 * 色塊（長條、扇形）上的文字要用深色還是白色：依底色的相對亮度（WCAG）選對比較高的那個。
 * 解析不了的顏色（例如沒解開的 CSS 變數）回傳白色。
 */
export declare function readableTextColor(background: string): '#ffffff' | '#111827';
/** 標題放不下就截短；截短了 full 才有值，是完整的文字（放進 <title>，滑過可看） */
export declare function fitLabel(text: string, maxWidth: number, fontSize: number): {
    text: string;
    full: string | null;
};
/** 圖塊裡的名稱：放不下就截短，連兩個字都放不下就不寫（剩一個字加「…」看不出是什麼，完整名稱在提示框裡） */
export declare function insideNames(names: readonly string[], room: number | readonly number[], fontSize: number): string[];
/** 依量測函式截斷文字，超出時補「…」（二分找放得下的最長前綴）；量不到字型時用 estimateTextWidth */
export declare function truncateText(text: string, maxWidth: number, measure: (s: string) => number): string;
