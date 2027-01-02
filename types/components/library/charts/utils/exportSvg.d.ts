/**
 * 匯出圖片：把頁面上的 <svg> 複製成不靠頁面樣式也看得到的樣子（圖表內部使用，沒有匯出）
 *
 * 圖表的顏色、位置多半來自 CSS 變數、class 與 style，離開頁面就失效，要換成一般的 SVG 屬性。
 * 只寫跟上一層不一樣的：檔案小，貼進簡報後改一個群組的顏色，裡面的也會跟著變。
 *
 * 其他軟體跟瀏覽器不一樣的地方在這裡換掉（LibreOffice 實際開過）：
 * - rgba(…) 會變成黑色 → 色碼＋不透明度
 * - 看不懂 dominant-baseline → 直接算出基線的位置
 * - 看不懂 paint-order，文字會被自己的描邊蓋住 → 描邊與文字分成兩個
 * - 看不見的感應區會變成黑色方塊 → 不寫進檔案
 */
import { type MeasureFont } from './exportText';
import { type Box } from './exportPaint';
export declare const XLINK_NS = "http://www.w3.org/1999/xlink";
export type Matrix = [number, number, number, number, number, number];
export declare const multiply: (m: Matrix, n: Matrix) => Matrix;
/** 計算後的 transform（matrix(…)）；沒有變形或看不懂為 null */
export declare function matrixOf(css: string | undefined): Matrix | null;
/** 以 (x, y) 為中心的變形，寫成 transform 屬性 */
export declare function matrixAttr(m: Matrix, x?: number, y?: number): string;
/** 畫面上的圖（<img>、<image>、<canvas>）→ data URL。跨來源的讀不出來，為 null */
export declare function pictureUrl(source: HTMLImageElement | HTMLCanvasElement | SVGImageElement, width: number, height: number): string | null;
/** 嵌進檔案的圖。xlink:href 新舊軟體都認得 */
export declare function imageElement(url: string, box: Box): SVGImageElement;
export interface SvgCopier {
    /** 整個 <svg> 放進 box 的位置，變成一個 <g>；沒有東西可畫時為 null */
    copy: (svg: SVGSVGElement, box: Box) => SVGGElement | null;
    /** 單獨一個元素（別張圖的漸層、標記） */
    piece: (node: Element) => SVGElement[];
}
/**
 * @param addDef 放進匯出檔的 <defs>，回傳 id
 * @param onHtml <foreignObject> 裡的 HTML 交給誰畫
 */
export declare function svgCopier(measure: MeasureFont, addDef: (node: SVGElement) => string, onHtml?: (node: Element) => void): SvgCopier;
