export interface LotHoldEntry {
    lot: string;
    action: 'hold' | 'release';
    /** 時間（epoch 毫秒） */
    at: number;
    /** 凍結原因或解除的判定結果 */
    reason?: string;
    note?: string;
    /** 操作人 */
    by?: string;
    /** 授權人（解除時） */
    approver?: string;
}
export interface LotHoldState {
    lot: string;
    held: boolean;
    /** 凍結中：最後一次凍結的紀錄 */
    hold: LotHoldEntry | null;
    /** 這個批號的所有紀錄（依時間） */
    entries: LotHoldEntry[];
}
export declare function lotHoldEntries(history: readonly LotHoldEntry[], lot: string): LotHoldEntry[];
export declare function lotHoldState(history: readonly LotHoldEntry[], lot: string): LotHoldState;
export declare function isLotHeld(history: readonly LotHoldEntry[], lot: string): boolean;
/** 目前凍結中的批（依凍結時間，最新的在前） */
export declare function activeHolds(history: readonly LotHoldEntry[]): LotHoldEntry[];
