/**
 * serials - 序號收集的檢查與匯出（ChptSerialCollector 使用，也可單獨用在匯入、後端回傳的檢查）
 *
 * - normalizeSerial：去掉前後空白與控制字元（掃描槍有時會多送），預設轉大寫
 * - checkSerial：格式、重複、自訂規則
 * - serialsToCsv / serialsToText：匯出成 CSV（Excel 可直接開、不會把 0 開頭的號碼吃掉）或每行一個
 */
export type SerialRejectReason = 'empty' | 'pattern' | 'duplicate' | 'invalid' | 'exists' | 'full';
export interface NormalizeSerialOptions {
    /** 轉大寫，預設 true */
    uppercase?: boolean;
}
export interface CheckSerialOptions {
    /** 格式（整串要符合） */
    pattern?: RegExp | null;
    /** 自訂規則：回傳 true 通過，字串為錯誤訊息 */
    validate?: ((code: string, list: readonly string[]) => true | string) | null;
}
export interface SerialCheck {
    ok: boolean;
    reason?: Exclude<SerialRejectReason, 'exists' | 'full'>;
    /** validate 回傳的訊息 */
    message?: string;
    /** 重複時：已存在的位置 */
    index?: number;
}
/** 整理序號：去掉前後空白與控制字元，預設轉大寫 */
export declare function normalizeSerial(code: string, options?: NormalizeSerialOptions): string;
/** 檢查一個（已整理過的）序號能不能加進清單 */
export declare function checkSerial(code: string, list: readonly string[], options?: CheckSerialOptions): SerialCheck;
/** 清單中重複的序號（匯入、後端資料檢查用） */
export declare function findDuplicateSerials(list: readonly string[]): string[];
export interface SerialsCsvOptions {
    /** 表頭，預設 ['No', 'Serial'] */
    header?: [string, string];
    /** 每一列多加的欄位（例如箱號、工單），放在最後 */
    extra?: Record<string, string>;
    /** 序號用 ="..." 包起來，Excel 打開時不會變成科學記號或吃掉 0，預設 true */
    excelText?: boolean;
}
/** 匯出 CSV（含 BOM，Excel 直接開不會亂碼） */
export declare function serialsToCsv(list: readonly string[], options?: SerialsCsvOptions): string;
/** 每行一個序號 */
export declare function serialsToText(list: readonly string[]): string;
