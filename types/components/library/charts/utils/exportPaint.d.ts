export interface Box {
    x: number;
    y: number;
    width: number;
    height: number;
}
export interface Paint {
    color: string;
    opacity: number;
}
/** 小數第三位以後看不出差別，也避開 1e-7 這種有些軟體不認得的寫法 */
export declare const num: (v: number, digits?: number) => number;
/** 建一個 SVG 元素；undefined 的屬性不寫 */
export declare function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs?: Record<string, string | number | undefined>): SVGElementTagNameMap[K];
/** CSS 顏色 → 色碼與不透明度；完全透明（不用畫）為 null */
export declare function toPaint(css: string | undefined): Paint | null;
/** 顏色寫成屬性：fill="#rrggbb" fill-opacity="0.5" */
export declare const paintAttrs: (key: "fill" | "stroke" | "stop", paint: Paint | null) => Record<string, string | number | undefined>;
/** CSS 的 linear-gradient → <linearGradient>；其他種類的漸層、圖片為 null */
export declare function gradientOf(css: string, box: Box): SVGLinearGradientElement | null;
/** 上、右、下、左 */
type Sides<T> = [T, T, T, T];
/** 左上、右上、右下、左下；水平與垂直半徑 */
export type Radii = Sides<[number, number]>;
/** 圓角半徑；加起來比邊長還長時照 CSS 的規則一起縮小（rounded-full 是 9999px） */
export declare function radiiOf(style: CSSStyleDeclaration, { width, height }: Box): Radii;
/** 圓角方塊：四個角一樣用 <rect>（貼進簡報後比較好改），不一樣才用路徑 */
export declare function roundRect(box: Box, radii: Radii, attrs?: Record<string, string | number | undefined>): SVGElement;
export interface Border {
    width: number;
    paint: Paint | null;
    style: string;
}
export declare const bordersOf: (style: CSSStyleDeclaration) => Sides<Border>;
/** 框線以內（padding box）：內容從這裡開始被切掉 */
export declare const insideBorder: (box: Box, radii: Radii, borders: Sides<Border>) => [Box, Radii];
/** 邊緣對齊到整數，跟畫面上一樣清楚；太細的（不到半格）保留原本的寬度，不會消失 */
export declare function snap(box: Box): Box;
/**
 * 合併框線的表格（border-collapse）：線畫在格線正中間，不是畫在格子裡面
 * @param across 只畫這一段寬度（固定的欄位要把整列的線也補上）
 */
export declare function paintGridLines(style: CSSStyleDeclaration, outer: Box, into: SVGElement, addDef: (node: SVGElement) => string, across?: Box): void;
/**
 * 一個 HTML 元素自己的樣子：選取框、底色、漸層、框線
 * @param framed 畫不畫框線
 */
export declare function paintBox(style: CSSStyleDeclaration, outer: Box, into: SVGElement, addDef: (node: SVGElement) => string, framed?: boolean): {
    box: Box;
    radii: Radii;
    borders: Sides<Border>;
};
export {};
