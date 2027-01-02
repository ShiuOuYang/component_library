/**
 * 設備故障間隔：由停機紀錄算出期間內的故障次數、停機時間、MTBF、MTTR 與可用率。
 */
export interface MtbfEvent {
    id: string;
    /** 設備 id */
    asset: string;
    /** 停機時間 ms */
    downAt: number;
    /** 復機時間 ms；未復機不給 */
    upAt?: number;
    /** 故障原因 */
    cause: string;
    by?: string;
}
export interface MtbfStats {
    /** 期間內發生的故障次數 */
    failures: number;
    /** 期間內已修復的次數 */
    repairs: number;
    /** 期間內停機總時間 ms（跨期間的只算重疊部分） */
    downtime: number;
    /** 期間內運轉總時間 ms */
    uptime: number;
    /** 平均故障間隔 ms；沒有故障為 null */
    mtbf: number | null;
    /** 平均修復時間 ms；沒有修復為 null */
    mttr: number | null;
    /** 可用率 0–1 */
    availability: number;
    /** 目前停機中的事件數 */
    open: number;
}
/** 計算 [from, to) 期間的統計；assetCount 為納入的設備台數 */
export declare function mtbfStats(events: readonly MtbfEvent[], from: number, to: number, assetCount?: number): MtbfStats;
/** 期間內最常見的故障原因，依次數再依停機時間排序 */
export declare function mtbfTopCauses(events: readonly MtbfEvent[], from: number, to: number, n?: number): {
    cause: string;
    count: number;
    downtime: number;
}[];
/** 毫秒轉小時（一位小數） */
export declare function mtbfHours(ms: number | null): string;
/** 下一個故障編號 FL-YYMMDD-NNN */
export declare function nextFailureId(events: readonly {
    id: string;
}[], now?: number): string;
export type MtbfRejectKind = 'noAsset' | 'noCause' | 'alreadyDown' | 'notDown';
