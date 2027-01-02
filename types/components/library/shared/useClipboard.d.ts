import { type MaybeRefOrGetter, type Ref } from 'vue';
/**
 * useClipboard / copyToClipboard / readClipboard — 剪貼簿
 *
 * ChptCopyButton、ChptLogViewer、ChptJsonViewer 原本各寫一份 `navigator.clipboard.writeText`，
 * 只有 CopyButton 有退路。這裡統一：
 *
 * - 先用 Clipboard API；不能用（非 https、舊瀏覽器、權限被擋）時退回 `execCommand('copy')`，兩者都失敗才算失敗
 * - 傳二維陣列時寫成 TSV（`\t` 分欄、`\r\n` 分列，含換行 / tab 的格子加引號）：貼到 Excel / 試算表剛好一格一格
 * - `html`：同時放一份 HTML（貼到 Word / Outlook 保留表格），純文字的地方仍然拿到 text
 * - `copied` / `failed` 在 `resetAfter` 毫秒後自動變回 false（按鈕的勾勾）；元件卸載時清掉計時器
 * - `read()`：讀剪貼簿文字（瀏覽器會問權限；不支援或被拒回傳 null）
 */
/** 文字，或一列一列的表格資料（寫成 TSV） */
export type ClipboardContent = string | readonly (readonly (string | number | boolean | null | undefined)[])[];
export interface CopyToClipboardOptions {
    /** 同時寫入的 HTML（例如表格的 `<table>`）；瀏覽器不支援多種格式時只寫文字 */
    html?: string;
}
/** 表格資料 → TSV；文字原樣 */
export declare function clipboardText(content: ClipboardContent): string;
/** 這個環境能不能複製（Clipboard API 或 execCommand 其中之一） */
export declare function isClipboardSupported(): boolean;
/** 能不能讀剪貼簿（只有 Clipboard API 可以；使用時瀏覽器仍可能要求權限） */
export declare function isClipboardReadSupported(): boolean;
/**
 * 複製到剪貼簿；失敗時丟出錯誤（Clipboard API 的錯誤，或 execCommand 失敗）。
 * 不想處理例外時用 useClipboard().copy，回傳 true / false。
 */
export declare function copyToClipboard(content: ClipboardContent, options?: CopyToClipboardOptions): Promise<void>;
/** 讀剪貼簿文字；不支援或被拒時丟出錯誤 */
export declare function readClipboard(): Promise<string>;
export interface UseClipboardOptions {
    /** copied / failed 維持多久（ms）；0 = 不自動重設。預設 2000 */
    resetAfter?: MaybeRefOrGetter<number>;
}
export interface UseClipboardReturn {
    /** 建立時檢查：這個環境能不能複製 */
    isSupported: boolean;
    /** 建立時檢查：能不能讀剪貼簿 */
    canRead: boolean;
    /** 剛複製成功（resetAfter 後變回 false） */
    copied: Readonly<Ref<boolean>>;
    /** 剛複製失敗（resetAfter 後變回 false） */
    failed: Readonly<Ref<boolean>>;
    /** 最近一次的錯誤（複製或讀取）；成功時清成 null */
    error: Readonly<Ref<unknown>>;
    /** 最近一次複製成功的文字 */
    text: Readonly<Ref<string>>;
    /** 複製；成功回傳 true */
    copy: (content: ClipboardContent, options?: CopyToClipboardOptions) => Promise<boolean>;
    /** 讀剪貼簿文字；不支援或被拒回傳 null（原因在 error） */
    read: () => Promise<string | null>;
    /** 立刻把 copied / failed 變回 false */
    reset: () => void;
}
export declare function useClipboard(options?: UseClipboardOptions): UseClipboardReturn;
