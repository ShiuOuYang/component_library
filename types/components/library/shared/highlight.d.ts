/**
 * 關鍵字標示：把文字依關鍵字切段（純函式，不碰 DOM）
 */
export interface HighlightPart {
    text: string;
    match: boolean;
    /** 符合的是第幾個關鍵字（依呼叫時的順序；不符合的段落為 -1），給多色標示用 */
    keyword: number;
}
export interface HighlightOptions {
    /** 區分大小寫（預設不分） */
    caseSensitive?: boolean;
    /**
     * 整字比對：關鍵字開頭 / 結尾是英數字時，前後不可緊接英數字（SPC 不會標到 SPCX）。
     * 中文沒有空白斷詞，以中文開頭 / 結尾的一側不受限制。
     */
    wholeWord?: boolean;
    /** 字串查詢以空白拆成多個關鍵字（搜尋框常用） */
    splitWords?: boolean;
}
/** @internal 照字面比對：. * ? 這些不當成正規式的符號 */
export declare const escapeRegExp: (s: string) => string;
/** 正規化關鍵字：去頭尾空白、去空字串、去重複（不分大小寫時以小寫判斷重複） */
export declare function normalizeKeywords(query: string | readonly string[] | null | undefined, options?: HighlightOptions): string[];
/**
 * 把 text 依關鍵字切段。相鄰的不符合段落會合併；沒有任何符合時回傳一段原文。
 *
 * @example splitHighlight('SMT-L3 回焊爐溫度異常', ['回焊', '異常'])
 * // → [{ text: 'SMT-L3 ', match: false }, { text: '回焊', match: true, keyword: 0 }, ...]
 */
export declare function splitHighlight(text: string | number | null | undefined, query: string | readonly string[] | null | undefined, options?: HighlightOptions): HighlightPart[];
/** 符合的次數（不切段，給「找到 N 筆」之類的計數用） */
export declare function countHighlight(text: string | number | null | undefined, query: string | readonly string[] | null | undefined, options?: HighlightOptions): number;
/** 文字是否含任一關鍵字（沒有關鍵字時視為符合，方便直接拿來過濾清單） */
export declare function matchesHighlight(text: string | number | null | undefined, query: string | readonly string[] | null | undefined, options?: HighlightOptions): boolean;
