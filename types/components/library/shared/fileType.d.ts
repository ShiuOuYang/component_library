export type FileKind = 'image' | 'pdf' | 'sheet' | 'doc' | 'slide' | 'archive' | 'video' | 'audio' | 'text' | 'cad' | 'other';
/** 副檔名（小寫、不含點）；沒有時回傳空字串 */
export declare function fileExtension(name: string): string;
/** 檔案種類：先看副檔名，沒有再看 MIME */
export declare function fileKind(name: string, mime?: string): FileKind;
/** Material Symbols 圖示名稱 */
export declare const FILE_KIND_ICON: Record<FileKind, string>;
/**
 * 檔案網址是否可以放進 href / src：isSafeUrl 允許的之外，再接受剛選的檔案產生的 blob:；
 * 縮圖（image）另外接受 data:image/（img 不會執行內容）
 */
export declare function isSafeFileUrl(url: string | undefined, as?: 'link' | 'image'): url is string;
/**
 * 檔案是否符合 accept（同 input 的 accept：副檔名 `.xlsx`、`image/*`、完整 MIME，以逗號分隔）。
 * accept 空白時一律符合。檔案對話框的 accept 只是建議、拖放完全不受限，收到檔案時要自己再檢查一次。
 */
export declare function matchesAccept(file: {
    name: string;
    type?: string;
}, accept: string | undefined): boolean;
/** 檔案大小：`512 B`、`1.5 KB`、`23 MB`（10 以下留一位小數） */
export declare function formatFileSize(bytes: number): string;
