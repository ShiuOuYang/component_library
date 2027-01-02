/**
 * 圖表匯出：把畫面上的一塊區域（圖表 + 圖例 + 標題）轉成獨立的 SVG / PNG，或把資料轉成 CSV。
 *
 * 為什麼自己轉、不用 <foreignObject> 把 HTML 整包塞進 SVG：
 *   foreignObject 的 SVG 在 PowerPoint、Illustrator、Inkscape 裡都畫不出來 —— 匯出 SVG 多半就是要貼進簡報。
 *   這裡改成「看到什麼畫什麼」的純 SVG：
 *     - <svg>：複製成一個群組，頁面樣式給的顏色與位置換成一般的屬性（utils/exportSvg）
 *     - <canvas>（大量資料模式的散點、長條）、<img>、圖示字型：嵌成 <image>
 *     - HTML（圖例、標題、統計面板、表格）：底色、漸層、框線畫成圖形（utils/exportPaint），
 *       文字照畫面上量到的位置寫成 <text>（utils/exportText），輸入框的值、勾選也畫（utils/exportControls）
 *   PNG 由同一份 SVG 畫到 canvas 產生，兩種格式內容一致。
 *
 * 不會出現在匯出結果裡的：
 *   - display:none、visibility:hidden、opacity:0 的元素
 *   - 螢幕閱讀器專用（1×1 px 裁切）的元素
 *   - 標了 data-export-ignore 的元素（例如重設縮放鈕、外框自己的工具列）
 *   - 模糊的陰影、::before / ::after 的裝飾
 */
export type ChartExportFormat = 'png' | 'svg';
export interface ChartExportOptions {
    /** 底色（CSS 顏色）。不給時取區域本身（或最近有底色的祖先）的底色；'transparent' 為透明 */
    background?: string;
    /** PNG 的倍率（預設 2，簡報投影也清楚） */
    scale?: number;
    /** 四周留白（px，預設 12） */
    padding?: number;
    /**
     * 把圖上用到的網頁字型放進檔案（exportChart 用）。
     * PNG 預設開啟，字才會跟畫面一樣；SVG 預設關閉：檔案會大很多，簡報與繪圖軟體也讀不到裡面的字型
     */
    embedFonts?: boolean;
}
/**
 * 把一塊 HTML 區域（或單獨一個 <svg>）轉成獨立的 SVG 字串（純 SVG，不含 foreignObject）。
 * 回傳的 width / height 是 CSS px（不含倍率）。
 */
export declare function elementToSvg(root: HTMLElement | SVGSVGElement, options?: ChartExportOptions): {
    svg: string;
    width: number;
    height: number;
};
/** SVG 字串 → PNG Blob（瀏覽器專用）。整張超過瀏覽器畫布的上限時（攤開的長表格）自動降低倍率 */
export declare function svgToPng(svg: string, width: number, height: number, scale?: number): Promise<Blob>;
/** 把一塊區域匯出成 PNG 或 SVG 的 Blob */
export declare function exportChart(root: HTMLElement | SVGSVGElement, format: ChartExportFormat, options?: ChartExportOptions): Promise<Blob>;
export interface CsvColumn {
    key: string;
    title?: string;
}
/** 資料列 → CSV 字串（不含 BOM）。不給 columns 時用第一列的欄位 */
export declare function toCsv(rows: Record<string, any>[], columns?: CsvColumn[]): string;
/** CSV Blob：加上 UTF-8 BOM，Excel 才不會把中文讀成亂碼 */
export declare function csvBlob(rows: Record<string, any>[], columns?: CsvColumn[]): Blob;
/** 觸發瀏覽器下載（實作在 shared/download，這裡保留匯出相容） */
export { downloadBlob } from '../../shared/download';
