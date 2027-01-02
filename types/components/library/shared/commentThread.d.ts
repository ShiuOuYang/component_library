/**
 * 留言串（ChptCommentThread）的資料操作與相對時間。所有函式都不改原陣列。
 */
export interface CommentAuthor {
    id: string;
    name: string;
    /** 頭像網址；沒有時顯示名字第一個字 */
    avatar?: string;
}
export interface CommentAttachment {
    name: string;
    url?: string;
    /** 位元組 */
    size?: number;
}
export interface CommentItem {
    id: string;
    author: CommentAuthor;
    /** 內容（提及標記字串，同 ChptMentionInput 的 v-model） */
    body: string;
    createdAt: number | string | Date;
    editedAt?: number | string | Date | null;
    /** 已解決（只用在最上層的留言） */
    resolved?: boolean;
    resolvedBy?: CommentAuthor | null;
    /** 已刪除但還有回覆：保留位置、不顯示內容 */
    deleted?: boolean;
    replies?: CommentItem[];
    attachments?: CommentAttachment[];
}
export declare const toMs: (t: number | string | Date) => number;
export type RelativeUnit = 'now' | 'minute' | 'hour' | 'day' | 'date';
/** 相對時間：1 分鐘內為 now、1 小時內幾分鐘、1 天內幾小時、7 天內幾天，再久為 date（顯示日期） */
export declare function relativeTime(t: number, now: number): {
    unit: RelativeUnit;
    n: number;
};
/** 留言總數（含回覆，不含已刪除的佔位） */
export declare function countComments(items: readonly CommentItem[]): number;
/** 找留言與它的父留言 id */
export declare function findComment(items: readonly CommentItem[], id: string): {
    comment: CommentItem;
    parentId: string | null;
} | null;
/** 新增留言（parentId 為 null 時是最上層） */
export declare function addComment(items: readonly CommentItem[], comment: CommentItem, parentId: string | null): CommentItem[];
/** 修改某一則留言 */
export declare function updateComment(items: readonly CommentItem[], id: string, patch: Partial<CommentItem>): CommentItem[];
/**
 * 刪除留言：有回覆的最上層留言改成「已刪除」佔位（保留回覆）；
 * 刪掉最後一則回覆時，已刪除的佔位也一起移除。
 */
export declare function removeComment(items: readonly CommentItem[], id: string): CommentItem[];
/** 依建立時間排序最上層（回覆一律由舊到新） */
export declare function sortComments(items: readonly CommentItem[], order: 'oldest' | 'newest'): CommentItem[];
/** 檔案大小：1.2 MB 這種寫法 */
export declare function formatBytes(n: number): string;
/** 預設的 id 產生器 */
export declare function commentId(): string;
