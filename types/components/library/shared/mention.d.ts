/**
 * 提及輸入（ChptMentionInput）的文字處理。
 *
 * 值（v-model）是帶標記的字串：一般文字 + `@[顯示名稱](id)`（觸發字元可以是 @、# 等）。
 * 輸入框裡看到的是「純文字」：標記換成 `@顯示名稱`。
 * 使用者在純文字上編輯，這裡把編輯換算回標記字串：
 * - 刪除碰到提及時，整個提及一起刪掉（不會留下半個名字）
 * - 在提及中間打字時，這個提及變回一般文字（保留文字，只是不再是提及）
 */
export interface MentionOption {
    id: string;
    label: string;
    /** 次要說明（部門、工單狀態…） */
    description?: string;
    [key: string]: any;
}
export interface Mention {
    trigger: string;
    id: string;
    label: string;
    /** 在純文字中的範圍（含觸發字元） */
    start: number;
    end: number;
    /** 在標記字串中的範圍 */
    mStart: number;
    mEnd: number;
}
export interface ParsedMentions {
    plain: string;
    mentions: Mention[];
}
export declare function mentionMarkup(trigger: string, label: string, id: string): string;
/** 標記字串 → 純文字與提及清單 */
export declare function parseMentions(value: string, triggers: readonly string[]): ParsedMentions;
/**
 * 使用者在純文字上改成 nextPlain：換算成新的標記字串。
 * 依「共同前綴 / 後綴」找出改動的範圍。
 */
export declare function applyPlainEdit(value: string, nextPlain: string, triggers: readonly string[]): string;
export interface MentionQuery {
    trigger: string;
    query: string;
    /** 觸發字元在純文字中的位置 */
    start: number;
}
/**
 * 游標前是不是正在輸入提及：觸發字元在開頭或空白 / 標點之後，之後到游標之間沒有換行，
 * （allowSpaces 為 false 時也沒有空白），長度不超過 maxLength，而且不在既有的提及裡。
 */
export declare function findMentionQuery(plain: string, caret: number, triggers: readonly string[], mentions?: readonly Mention[], o?: {
    allowSpaces?: boolean;
    maxLength?: number;
}): MentionQuery | null;
/**
 * 把純文字 [start, caret) 這段（觸發字元 + 查詢字）換成提及；後面補一個空白。
 * 回傳新的標記字串與新游標位置（純文字）。
 */
export declare function insertMention(value: string, start: number, caret: number, trigger: string, option: MentionOption, triggers: readonly string[]): {
    value: string;
    caret: number;
};
/** 依名稱 / id / 說明過濾（不分大小寫），名稱開頭符合的排前面 */
export declare function filterMentionOptions(options: readonly MentionOption[], query: string, limit?: number): MentionOption[];
/** 提及的增減（以 trigger + id 比對，同一個人提到兩次算兩個） */
export declare function diffMentions(before: readonly Mention[], after: readonly Mention[]): {
    added: Mention[];
    removed: Mention[];
};
