/**
 * 快速換模（SMED）分析：把換模步驟分成內部作業（必須停機）與外部作業（可在運轉中做），
 * 標記可改為外部作業的內部步驟，算出改善後的停機時間與是否達到單分鐘換模目標。
 */
export type SmedType = 'internal' | 'external';
export interface SmedStep {
    id: string;
    name: string;
    /** 秒 */
    seconds: number;
    type: SmedType;
    /** 內部作業可改為外部作業 */
    convertible?: boolean;
}
export interface SmedSummary {
    total: number;
    internal: number;
    external: number;
    /** 可外部化的內部作業秒數 */
    convertible: number;
    /** 改善後停機秒數 */
    after: number;
    /** 停機時間縮減比例 0–1 */
    reduction: number;
    count: number;
}
export declare function smedSummary(steps: readonly SmedStep[]): SmedSummary;
/** 內部作業依時間由長到短，找出最值得改善的步驟 */
export declare function smedTopInternal(steps: readonly SmedStep[], n?: number): SmedStep[];
/** 秒數顯示 m:ss（超過一小時 h:mm:ss） */
export declare function smedClock(sec: number): string;
export declare function nextSmedId(steps: readonly SmedStep[]): string;
export type SmedRejectKind = 'noName' | 'badTime' | 'notFound';
