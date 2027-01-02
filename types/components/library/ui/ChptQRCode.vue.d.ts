/**
 * ChptQRCode —— 產生 QR Code（工單、序號標籤、登入連結）
 *
 * - SVG 繪製：任何尺寸都銳利，列印也清楚
 * - 中文等非 ASCII 內容先轉成 UTF-8 位元組
 *   （qrcode-generator 預設只取每個字元的低 8 位元，中文會變成亂碼、掃出來是錯的內容）
 * - 顏色預設永遠是「白底黑碼」：深色模式也不反轉 —— 很多掃描器讀不了反白的 QR Code
 * - 放 Logo 時自動用最高容錯等級 H（中間被蓋住約 7% 仍可掃）
 */
type Level = 'L' | 'M' | 'Q' | 'H';
interface ChptQRCodeProps {
    value: string;
    /** 邊長（px） */
    size?: number;
    /** 容錯等級：L 7% / M 15% / Q 25% / H 30%；有 icon 時強制 H */
    level?: Level;
    /** 碼的顏色（深色） */
    color?: string;
    /** 底色（淺色）；要與 color 有足夠對比才掃得出來 */
    bgColor?: string;
    /** 四周留白（模組數）；規格建議 4，嵌在卡片裡 2 也夠 */
    margin?: number;
    /** 中央 Logo 圖片網址 */
    icon?: string;
    /** Logo 佔碼的比例（0.1–0.3） */
    iconRatio?: number;
    bordered?: boolean;
    /** active：正常；expired：過期（顯示重新產生）；loading：產生中 */
    status?: 'active' | 'expired' | 'loading';
    expiredText?: string;
    /** 螢幕閱讀器唸的名稱；預設「QR Code：內容」 */
    title?: string;
}
/**
 * 輸出 PNG（data URL）。scale = 每個模組幾個像素。
 * 沒有 canvas 的環境（SSR、測試）回傳 null。
 */
declare function toDataURL(scale?: number): string | null;
/** 下載成 PNG（Logo 不含在內，避免跨網域圖片讓 canvas 無法輸出） */
declare function download(filename?: string): boolean;
declare const __VLS_export: import("vue").DefineComponent<ChptQRCodeProps, {
    toDataURL: typeof toDataURL;
    download: typeof download;
    matrix: import("vue").ComputedRef<boolean[][] | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    refresh: () => any;
}, string, import("vue").PublicProps, Readonly<ChptQRCodeProps> & Readonly<{
    onRefresh?: (() => any) | undefined;
}>, {
    title: string;
    status: "active" | "expired" | "loading";
    margin: number;
    size: number;
    color: string;
    icon: string;
    bgColor: string;
    level: Level;
    bordered: boolean;
    iconRatio: number;
    expiredText: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
