import { type Box } from './exportPaint';
import { type MeasureFont } from './exportText';
/** 扣掉框線與內距 */
export declare function contentBox(style: CSSStyleDeclaration, box: Box): Box;
/** 勾選框、滑桿的底色與框線是瀏覽器畫的，樣式裡寫的不算 */
export declare const isNativeFace: (node: Element, style: CSSStyleDeclaration) => boolean;
/** 表單元件的內容；不是表單元件時為 null */
export declare function controlParts(node: Element, style: CSSStyleDeclaration, box: Box, measure: MeasureFont): (SVGElement | null)[] | null;
/** 清單前面的符號（<summary> 的三角形、<li> 的圓點與編號） */
export declare function markerPart(node: Element, style: CSSStyleDeclaration, box: Box, measure: MeasureFont): SVGElement | null;
export declare const isIcon: (node: Element) => boolean;
/**
 * 圖示字型的圖示 → 一張小圖
 * @description 字型在匯出的檔案裡載不到，直接寫成文字會變成「chevron_right」。頁面上已經載入的字型 canvas 用得到，畫好再嵌進去
 */
export declare function iconPart(node: HTMLElement, style: CSSStyleDeclaration, at: {
    x: number;
    y: number;
}, measure: MeasureFont): SVGElement | null;
