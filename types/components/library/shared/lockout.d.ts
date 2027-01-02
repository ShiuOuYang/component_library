/**
 * lockout - 上鎖掛牌（LOTO，ChptLockout 使用，也可在後端做同樣的檢查）
 *
 * 設備維修、清潔前要隔離每個能源點（電、氣、油壓、彈簧…）：
 * 每位作業人員在每個能源點掛上自己的鎖，全部上鎖後試啟動確認零能量才能作業；
 * 完工後每人只能解自己的鎖，全部解鎖後設備才能復機。
 */
export type EnergyType = 'electrical' | 'pneumatic' | 'hydraulic' | 'mechanical' | 'thermal' | 'chemical' | 'other';
export interface EnergyPoint {
    id: string;
    /** 顯示名稱，例如「主電源 MCB-3」 */
    name: string;
    type?: EnergyType;
    /** 隔離方式提示，例如「關斷並上鎖，按啟動鈕確認不動作」 */
    hint?: string;
}
export interface LockoutLock {
    id: string;
    type: 'lock' | 'unlock';
    /** 能源點 id */
    point: string;
    /** 作業人員 */
    person: string;
    /** 鎖具編號 */
    lock: string;
    /** epoch ms */
    at: number;
}
export interface LockoutVerify {
    id: string;
    type: 'verify';
    /** 確認的人 */
    person: string;
    at: number;
}
export type LockoutEntry = LockoutLock | LockoutVerify;
export interface ActiveLock {
    point: string;
    person: string;
    lock: string;
    at: number;
}
/** idle：沒有鎖；locking：還有點或人沒上鎖；locked：全部上鎖、還沒確認零能量；safe：可以作業；unlocking：確認過後開始解鎖 */
export type LockoutPhase = 'idle' | 'locking' | 'locked' | 'safe' | 'unlocking';
export interface LockoutState {
    phase: LockoutPhase;
    active: ActiveLock[];
    /** 有掛鎖的人 */
    persons: string[];
    /** 每個能源點目前的鎖 */
    byPoint: Record<string, ActiveLock[]>;
    /** 每個人還沒上鎖的能源點（perPerson 時） */
    missing: Record<string, string[]>;
    /** 有效的零能量確認 */
    verify: LockoutVerify | null;
}
export type LockoutRejectKind = 'point' | 'already' | 'lockInUse' | 'notLocked' | 'notOwner' | 'notReady';
/** 目前掛著的鎖（依紀錄順序重播） */
export declare function activeLocks(entries: readonly LockoutEntry[]): ActiveLock[];
/** 這一輪的紀錄：最後一次全部解鎖之後（依時間排序） */
export declare function currentSession(entries: readonly LockoutEntry[]): LockoutEntry[];
/**
 * 狀態。perPerson（預設 true）：每個掛鎖的人都要鎖住每個能源點；false 時每個點至少一把鎖即可。
 * 零能量確認要在最後一次上鎖之後才有效。
 */
export declare function lockoutState(points: readonly EnergyPoint[], entries: readonly LockoutEntry[], perPerson?: boolean): LockoutState;
/** 上鎖前的檢查 */
export declare function checkLock(points: readonly EnergyPoint[], entries: readonly LockoutEntry[], point: string, person: string, lock: string): LockoutRejectKind | null;
/** 解鎖前的檢查：只能解自己的鎖 */
export declare function checkUnlock(entries: readonly LockoutEntry[], point: string, person: string): LockoutRejectKind | null;
