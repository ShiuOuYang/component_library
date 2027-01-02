/**
 * 接料確認（ChptReelSplice）：上料點（SMT 料站、料斗、線軸架）快用完時接上新料。
 * 先指定上料點，再掃新料標籤；新料的料號要和上料點的料號一致、沒有過期、不是用過的料捲。
 *
 * 所有函式都是純函式。
 */
export interface FeedPoint {
    /** 上料點代號，例如站位 S01-12 */
    id: string;
    label?: string;
    /** 這個上料點要用的料號 */
    part: string;
    /** 目前裝著的料捲（沒有接料紀錄時用） */
    reel?: string;
}
export interface ReelLabel {
    /** 料捲序號 */
    reel: string;
    /** 料號 */
    part: string;
    lot?: string;
    qty?: number;
    /** 有效期限（epoch 毫秒） */
    expiresAt?: number;
}
export interface SpliceRecord {
    id: string;
    point: string;
    /** 接料前的料捲；不知道時為空字串 */
    fromReel: string;
    /** 接上的新料捲 */
    toReel: string;
    part: string;
    lot?: string;
    at: number;
    by?: string;
}
export type SpliceRejectKind = 'unreadable' | 'part' | 'used' | 'expired' | 'same';
/**
 * 預設的料捲標籤解析：`料捲|料號|批號|數量`，分隔符號可以是 | ; 或逗號。
 * 少於兩段（沒有料號）回傳 null。
 */
export declare function parseReelLabel(code: string): ReelLabel | null;
/** 上料點目前裝著的料捲：最後一筆接料紀錄，沒有時用 point.reel */
export declare function currentReel(records: readonly SpliceRecord[], point: FeedPoint): string;
/** 料捲是否用過（曾經接上，或是某個上料點目前裝著的） */
export declare function reelUsed(records: readonly SpliceRecord[], reel: string, points?: readonly FeedPoint[]): boolean;
/** 檢查新料能不能接到這個上料點 */
export declare function checkSplice(records: readonly SpliceRecord[], points: readonly FeedPoint[], point: FeedPoint, label: ReelLabel | null, now: number): SpliceRejectKind | null;
/** 這個上料點的接料紀錄，新到舊 */
export declare function splicesOf(records: readonly SpliceRecord[], pointId: string): SpliceRecord[];
