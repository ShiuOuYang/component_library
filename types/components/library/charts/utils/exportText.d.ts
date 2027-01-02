/** 字型的上緣、下緣、小寫 x 的高度（px，從基線算） */
export interface FontMetrics {
    ascent: number;
    descent: number;
    xHeight: number;
}
/** zoom：放大的圖（viewBox 比畫面小）字高的進位跟著放大後的大小走 */
export type MeasureFont = ((style: CSSStyleDeclaration, zoom?: number) => FontMetrics) & {
    width: (text: string, style: CSSStyleDeclaration) => number;
};
/** 量字型。一次匯出共用一個：同一種字只量一次 */
export declare function fontMeasurer(): MeasureFont;
/** dominant-baseline / alignment-baseline 指的那條線在基線上方多少 px */
export declare function baselineShift(style: CSSStyleDeclaration, measure: MeasureFont, zoom?: number): number;
/** 省略號的規則：右邊到哪裡為止；多行的（line-clamp）最後一行從哪裡開始、底到哪裡 */
export interface Cut {
    right: number;
    lastLine?: number;
    bottom?: number;
    /** 已經寫過省略號，後面的字不畫 */
    done: boolean;
}
export interface TextRun {
    text: string;
    /** 畫面座標 */
    left: number;
    right: number;
    baseline: number;
    top: number;
    bottom: number;
}
/** 一個文字節點在畫面上的每一行。行首行尾的空白不算（位置從第一個看得到的字開始） */
export declare function textRuns(node: Text, style: CSSStyleDeclaration, measure: MeasureFont, cut?: Cut): TextRun[];
/** 文字的樣式寫成屬性 */
export declare function fontAttrs(style: CSSStyleDeclaration): Record<string, string | number | undefined>;
/** 一段文字 → <text>。靠右、置中的用同一側對齊：換了字型（檔案在別台電腦打開）還是對得齊 */
export declare function textElement(run: TextRun, style: CSSStyleDeclaration, at: {
    x: number;
    y: number;
}, decoration?: string): SVGTextElement | null;
/** 直書的文字（writing-mode: vertical-rl）：直立的一個字一個 <text>，英數字轉 90 度 */
export declare function verticalText(node: Text, style: CSSStyleDeclaration, measure: MeasureFont, at: {
    x: number;
    y: number;
}): SVGTextElement[];
