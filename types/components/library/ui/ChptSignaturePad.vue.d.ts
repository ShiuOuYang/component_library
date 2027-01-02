import { type SignatureStroke } from '../shared/signature';
/**
 * ChptSignaturePad（CHPT 主題） - 簽名板
 *
 * 用途：簽收、點檢確認、放行簽核 —— 在平板上用手指或觸控筆簽名，存成圖片或 SVG。
 *   - 線條平滑、粗細隨速度（筆有壓力時隨壓力）變化，寫起來像真的簽名
 *   - 高解析度螢幕不糊（canvas 依 devicePixelRatio 放大）；簽名中不會捲動頁面（touch-action: none）
 *   - 多指觸控只取第一根手指，手掌碰到也不會亂畫
 *   - 每簽完一筆更新 v-model（PNG data URL；空白為 null），可復原上一筆、清除
 *   - 也可以輸出 SVG（toSVG()）或只裁出有簽名的範圍（trim）
 *
 * v-model 傳入既有的簽名圖（例如編輯舊單據）時會顯示在底下；清除會一併拿掉。
 */
interface ChptSignaturePadProps {
    /** v-model：PNG data URL（exportType 決定格式）；空白為 null */
    modelValue?: string | null;
    /** 簽名區高度（px） */
    height?: number;
    /** 寬度（CSS 值） */
    width?: string;
    /** 筆跡顏色（簽名區固定白底，請用深色） */
    penColor?: string;
    /** 最細線寬（px） */
    minWidth?: number;
    /** 最粗線寬（px） */
    maxWidth?: number;
    /** 標籤（螢幕閱讀器念的名稱） */
    label?: string;
    /** 空白時的提示文字 */
    placeholder?: string;
    /** 顯示下方的提示與復原 / 清除按鈕 */
    showToolbar?: boolean;
    /** v-model 只輸出有簽名的範圍（四周留 8px） */
    trim?: boolean;
    /** 輸出的背景色；不給為透明 */
    exportBackground?: string | null;
    /** 輸出格式 */
    exportType?: 'image/png' | 'image/jpeg' | 'image/webp';
    /** 錯誤訊息（例如必填） */
    errorText?: string;
    /** 是否禁用 */
    disabled?: boolean;
    /** 唯讀（顯示簽名，不能再畫） */
    readonly?: boolean;
}
/** 復原上一筆 */
declare function undo(): void;
/** 清除（包含 v-model 傳進來的既有簽名） */
declare function clear(): void;
/** 輸出成圖片（data URL）；空白時為空字串 */
declare function toDataURL(options?: {
    type?: string;
    quality?: number;
    trim?: boolean;
    background?: string | null;
}): string;
/** 輸出成 SVG（只含這次畫的筆跡，不含 v-model 傳進來的既有圖片）；空白時為空字串 */
declare function toSVG(options?: {
    trim?: boolean;
    background?: string | null;
}): string;
/** 取得 / 設定筆跡資料（存回後端再載入、或做簽名比對時用） */
declare function getStrokes(): SignatureStroke[];
declare function setStrokes(next: SignatureStroke[]): void;
declare const __VLS_export: import("vue").DefineComponent<ChptSignaturePadProps, {
    clear: typeof clear;
    undo: typeof undo;
    isEmpty: () => boolean;
    toDataURL: typeof toDataURL;
    toSVG: typeof toSVG;
    getStrokes: typeof getStrokes;
    setStrokes: typeof setStrokes;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    clear: () => any;
    end: (strokeCount: number) => any;
    "update:modelValue": (value: string | null) => any;
    begin: () => any;
}, string, import("vue").PublicProps, Readonly<ChptSignaturePadProps> & Readonly<{
    onClear?: (() => any) | undefined;
    onEnd?: ((strokeCount: number) => any) | undefined;
    "onUpdate:modelValue"?: ((value: string | null) => any) | undefined;
    onBegin?: (() => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    trim: boolean;
    width: string;
    height: number;
    modelValue: string | null;
    placeholder: string;
    readonly: boolean;
    errorText: string;
    maxWidth: number;
    showToolbar: boolean;
    minWidth: number;
    penColor: string;
    exportBackground: string | null;
    exportType: "image/png" | "image/jpeg" | "image/webp";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
