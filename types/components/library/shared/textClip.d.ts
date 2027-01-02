/**
 * 估算文字寬度、依可用寬度截斷（不量字型：給 SVG 標籤用，jsdom 與 SSR 沒有 measureText）
 */
/**
 * 文字約多寬（px），`size` 是字級
 * 🔧 原本每個英數都算 0.6 個字高（或固定 6.5px），大寫的代號（SMT_LINE_02）實際寬一到兩成，會被圖的邊緣切掉
 */
export declare function textWidth(text: string, size?: number): number;
export interface ClipTextOptions {
    /** 字級（px），預設 12 */
    size?: number;
    /** 至少留多少（中文一個字算 2、英數算 1），預設 2：再窄也至少留一個中文字或兩個英數 */
    min?: number;
}
/** 放得下就照寫，放不下留得下的前綴並補「…」 */
export declare function clipText(text: string, px: number, { size, min }?: ClipTextOptions): string;
/**
 * 一組名稱（同一欄、同一條軸）一起截短：平常留前面，跟 `clipText` 一樣。
 * 🔧 現場的代號常常前面都一樣（SMT_LINE_02_REFLOW_1～6），留前面會全部變成同樣的字、分不出是哪一個：
 *   這些改留後面（「…REFLOW_1」）；後面也一樣就留有差別的那一段（「…-01…」），或前後都留一點（「SMT…W_1」）
 * @param px 可以用多寬；每個名稱不一樣時給陣列
 */
export declare function clipNames(names: readonly string[], px: number | readonly number[], { size, min }?: ClipTextOptions): string[];
/** `clipNames` 的結果，給用名稱查的地方：回傳「名稱 → 要寫什麼」 */
export declare function nameClipper(names: readonly string[], px: number, options?: ClipTextOptions): (name: string) => string;
