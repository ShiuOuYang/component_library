/**
 * 指令面板的搜尋與快捷鍵：純函式，不碰 DOM
 */
export interface CommandMatch {
    /** 分數越高越前面；0 表示不符合 */
    score: number;
    /** 標籤裡符合的字元位置（給畫面標出來） */
    indices: number[];
}
/**
 * 模糊比對：查詢的每個字依序出現在文字裡即算符合（子序列）。
 * 分數：整段相符 > 開頭相符 > 從詞首開始的連續相符 > 縮寫（每個字都在詞首）> 詞中間的連續相符 > 分散的子序列；
 * 越短的文字分數越高。
 */
export declare function fuzzyMatch(query: string, text: string): CommandMatch;
export interface SearchableCommand {
    label: string;
    keywords?: string[];
    group?: string;
    description?: string;
}
/**
 * 一個指令的分數：標籤最重要，其次是關鍵字、群組與說明。
 * 查詢以空白分成多個詞時，每個詞都要在某個欄位找到（AND）。
 */
export declare function scoreCommand(query: string, cmd: SearchableCommand): CommandMatch;
/** 把文字依符合的位置切段，給畫面加粗 */
export declare function highlightParts(text: string, indices: number[]): Array<{
    text: string;
    match: boolean;
}>;
export declare const isMac: () => boolean;
interface ParsedHotkey {
    mod: boolean;
    ctrl: boolean;
    meta: boolean;
    alt: boolean;
    shift: boolean;
    key: string;
}
/**
 * 'mod+k'、'ctrl+shift+p'、'alt+/' → 結構；mod 是 Mac 的 ⌘、其他平台的 Ctrl。
 * 按鍵可用別名（esc、up、space、plus…）；'+' 本身寫成 'plus' 或結尾的 '++'（'mod++'）。
 */
export declare function parseHotkey(hotkey: string): ParsedHotkey;
/**
 * 鍵盤事件是否符合快捷鍵。
 * - e.key 不是英文字母時（注音 / 俄文等非拉丁鍵盤、Mac 的 ⌥ 組合、Shift+數字）改以實體按鍵 e.code 比對字母與數字；
 *   e.key 是英文字母時只看 e.key，Dvorak 等配置照字面對應
 * - 需要 Shift 才打得出的符號（'?'、'!'）不必寫 shift：e.key 相同就算
 */
export declare function matchHotkey(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'> & {
    code?: string;
}, hotkey: string, mac?: boolean): boolean;
/** 顯示用：Mac 用符號（⌘K），其他平台用文字（Ctrl+K） */
export declare function formatHotkey(hotkey: string, mac?: boolean): string[];
export {};
