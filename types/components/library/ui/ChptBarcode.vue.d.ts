import { type BarcodeFormat } from '../shared/barcode';
/**
 * ChptBarcode（CHPT 主題） - 一維條碼（Code 128 / Code 39）
 *
 * 工單、批號、箱號、儲位標籤 —— 大部分掃描槍都讀得到一維條碼，不一定支援 QR Code。
 *
 * - Code 128（預設）：完整 ASCII，自動切換字集（連續數字兩位一組，條碼短很多）
 * - Code 39：只有大寫英數與 - . 空白 $ / + %，舊系統與部分標籤機只吃這種；可加 mod 43 檢查碼
 * - SVG 繪製、模組寬度取整數像素（crispEdges）：列印不糊、掃描槍讀得到
 * - 預設白底黑條、左右各留 10 個模組的靜區 —— 深色模式也不反轉（掃描槍讀不了反白的條碼）
 * - 內容含無法編碼的字元時顯示錯誤，而不是畫出一個掃不出來的條碼
 * - 比容器寬時自己左右捲，不把版面撐開；不縮小：線條寬度變了可能就掃不到（列印時照原樣）
 */
interface ChptBarcodeProps {
    value: string;
    format?: BarcodeFormat;
    /** 一個窄模組的寬度（px）；標籤列印建議 2 以上 */
    moduleWidth?: number;
    /** 條的高度（px） */
    height?: number;
    /** 左右靜區（模組數）；太窄掃描槍會找不到起點 */
    quietZone?: number;
    /** 在條碼下方顯示文字 */
    showText?: boolean;
    /** 下方文字（預設為編碼的內容） */
    text?: string;
    fontSize?: number;
    /** 條與文字的間距（px） */
    textGap?: number;
    color?: string;
    background?: string;
    /** 外框留白（px） */
    padding?: number;
    /** Code 39 加上 mod 43 檢查碼 */
    checkDigit?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptBarcodeProps, {
    /** 目前條碼的 SVG 原始碼（給列印或下載用）；無法編碼時為空字串 */
    toSVG: () => string;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptBarcodeProps> & Readonly<{}>, {
    text: string;
    color: string;
    height: number;
    format: BarcodeFormat;
    fontSize: number;
    moduleWidth: number;
    quietZone: number;
    showText: boolean;
    textGap: number;
    background: string;
    padding: number;
    checkDigit: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
