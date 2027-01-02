/**
 * moldLife - 模具壽命（ChptMoldLife 使用，也可在後端做同樣的判斷）
 *
 * 每副模具累計打數：到保養打數要先保養才能再上機，到壽命上限就停用；
 * 接近保養或壽命時提早提醒。
 */
export interface Mold {
    id: string;
    name: string;
    /** 一模幾穴 */
    cavities?: number;
    /** 累計打數 */
    shots: number;
    /** 上次保養後的打數 */
    sincePm: number;
    /** 保養間隔（打數）；0 表示不管控 */
    pmInterval: number;
    /** 壽命上限（打數）；0 表示不管控 */
    life: number;
    /** 上次保養時間 */
    lastPmAt?: number;
}
export type MoldState = 'ok' | 'pmSoon' | 'nearEnd' | 'pmDue' | 'endOfLife';
export interface MoldStatus {
    state: MoldState;
    /** 距離保養還有幾打；不管控時為 null */
    pmLeft: number | null;
    /** 剩餘壽命打數；不管控時為 null */
    lifeLeft: number | null;
    pmRatio: number | null;
    lifeRatio: number | null;
}
export type MoldRejectKind = 'unknown' | 'pmDue' | 'endOfLife' | 'notMounted';
/** 依代碼找模具（不分大小寫） */
export declare function findMold(molds: readonly Mold[], id: string): Mold | null;
/** 模具狀態；warn 是提早提醒的比例（預設 0.9） */
export declare function moldStatus(mold: Mold, warn?: number): MoldStatus;
/** 上機前的檢查：要保養或壽命已到的不能上機 */
export declare function checkMoldMount(mold: Mold | null): MoldRejectKind | null;
/** 加打數（回傳新的模具物件） */
export declare function addMoldShots(mold: Mold, n: number): Mold;
/** 完成保養：保養後打數歸零（回傳新的模具物件） */
export declare function completeMoldPm(mold: Mold, at: number): Mold;
/** 打數換算產出數（打數 × 穴數） */
export declare function moldOutput(mold: Mold, shots?: number): number;
