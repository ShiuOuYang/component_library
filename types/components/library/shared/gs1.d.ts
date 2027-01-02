/**
 * GS1 條碼解析（GS1-128、GS1 DataMatrix、GS1 QR）
 *
 * 外箱、藥品、醫材上的條碼常常一次帶好幾個欄位：GTIN、批號、效期、序號、數量……
 * 用「應用識別碼（AI）」串在一起，例如：
 *
 *   (01)09501101530003(17)261231(10)AB-123
 *   ]d2 01 09501101530003 17 261231 10 AB-123 <GS> 21 SN0001   ← 實際掃到的（沒有括號，可變長度欄位後接 GS）
 *
 * parseGs1(raw) 兩種格式都吃：
 * - 掃描槍送出的原始字串：開頭的符號識別碼（]C1、]d2、]Q3、]e0）自動去掉；可變長度欄位以 GS（\x1d）分隔。
 *   很多掃描槍在鍵盤模式下送不出 GS，會改成別的字元（例如 ~ 或 |），用 separator 指定
 * - 人看的格式：(01)09501101530003(10)AB-123
 *
 * 結果包含每個欄位（AI、名稱、原始值、轉好的值），以及常用欄位的捷徑（gtin、lot、expiry、serial…）。
 * GTIN / SSCC / GLN 會檢查檢查碼；日期 YYMMDD 轉成 'YYYY-MM-DD'（日為 00 時是該月最後一天）；
 * 310n 這類帶小數位的數值轉成數字。
 */
export type Gs1Format = 'numeric' | 'alphanumeric' | 'date' | 'decimal';
export interface Gs1AiDefinition {
    /** 欄位代號（常用欄位有捷徑屬性） */
    key: string;
    /** 英文名稱（GS1 data title） */
    title: string;
    format: Gs1Format;
    /** 固定長度（不含 AI）；可變長度時為最大長度 */
    length: number;
    fixed: boolean;
    /** 有檢查碼（mod 10） */
    checkDigit?: boolean;
    /** decimal：單位 */
    unit?: string;
}
export interface Gs1Element {
    ai: string;
    key: string;
    title: string;
    /** 條碼裡的原始值 */
    raw: string;
    /** 轉好的值：日期 'YYYY-MM-DD'、decimal 為數字、其他為字串 */
    value: string | number;
    /** 檢查碼正確（沒有檢查碼的欄位一律 true） */
    valid: boolean;
    unit?: string;
}
export type Gs1ErrorCode = 'empty' | 'unknown-ai' | 'too-short' | 'too-long' | 'invalid-format' | 'invalid-date' | 'check-digit' | 'duplicate-ai';
export interface Gs1Error {
    code: Gs1ErrorCode;
    ai?: string;
    /** 出錯的位置（去掉符號識別碼之後的字元索引） */
    at: number;
}
export interface Gs1Result {
    /** 全部解析成功且檢查碼正確 */
    ok: boolean;
    elements: Gs1Element[];
    errors: Gs1Error[];
    /** 符號識別碼（]C1 等），沒有時為空字串 */
    symbology: string;
    gtin?: string;
    lot?: string;
    serial?: string;
    /** 效期 'YYYY-MM-DD'（AI 17） */
    expiry?: string;
    /** 製造日期（AI 11） */
    productionDate?: string;
    /** 數量（AI 30 或 37） */
    quantity?: number;
    sscc?: string;
}
export interface ParseGs1Options {
    /** 掃描槍用來代替 GS 的字元（例如 '~'、'|'）；預設只認 \x1d */
    separator?: string;
    /** 日期年份換算的基準年（預設今年）：與基準差 50 年以上時視為上 / 下個世紀 */
    referenceYear?: number;
}
export declare const GS1_GS = "\u001D";
/** 找出字串開頭的 AI */
export declare function lookupGs1Ai(text: string): (Gs1AiDefinition & {
    ai: string;
}) | null;
/** mod 10 檢查碼（GTIN、SSCC、GLN 共用）：傳入不含檢查碼的數字 */
export declare function gs1CheckDigit(digits: string): number;
/** 整串（含檢查碼）是否正確 */
export declare function isValidGs1Number(code: string): boolean;
/** GTIN-8 / 12 / 13 / 14 檢查碼是否正確 */
export declare function isValidGtin(code: string): boolean;
/** YYMMDD → 'YYYY-MM-DD'；日 00 表示該月最後一天。不合法時 null */
export declare function parseGs1Date(yymmdd: string, referenceYear?: number): string | null;
/** 解析 GS1 條碼字串 */
export declare function parseGs1(input: string, options?: ParseGs1Options): Gs1Result;
/** 轉成人看的格式：(01)09501101530003(10)AB-123 */
export declare function formatGs1(elements: readonly Pick<Gs1Element, 'ai' | 'raw'>[]): string;
/** 組出條碼要用的原始字串（可變長度欄位後面補 GS；固定長度的排前面比較省空間，這裡照給的順序） */
export declare function buildGs1(elements: readonly Pick<Gs1Element, 'ai' | 'raw'>[], separator?: string): string;
