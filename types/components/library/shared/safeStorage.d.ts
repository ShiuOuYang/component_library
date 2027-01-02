/**
 * localStorage 的安全讀寫
 *
 * 私密瀏覽、儲存空間停用、空間已滿時 localStorage 會丟錯；SSR / 測試環境可能根本沒有它。
 * 元件「記住設定」只是加分功能 —— 讀不到就當沒有、寫不進去就算了，不能讓元件跟著壞掉。
 * 原本 ChptTable、ChptCommandPalette、ChptDashboardGrid、useDarkMode 各寫一份 try/catch，收斂到這裡。
 */
/** 讀字串；沒有或讀不到時為 null */
export declare function readStoredString(key: string): string | null;
/** 寫字串；回傳是否成功 */
export declare function writeStoredString(key: string, value: string): boolean;
/**
 * 讀 JSON；沒有、壞掉、或 accept 判斷不合格時回傳 fallback。
 * accept 用來擋掉格式不對的舊資料（例如以前存的是物件、現在要陣列）
 */
export declare function readStoredJSON<T>(key: string, fallback: T, accept?: (value: unknown) => boolean): T;
/** 寫 JSON；回傳是否成功 */
export declare function writeStoredJSON(key: string, value: unknown): boolean;
/** 刪除；失敗時不丟錯 */
export declare function removeStored(key: string): void;
