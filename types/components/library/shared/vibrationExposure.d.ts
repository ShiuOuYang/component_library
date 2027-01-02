/**
 * 手臂振動暴露：依各工具的振動值（m/s²）與扳機時間，換算八小時等效振動暴露 A(8) 與暴露點數。
 * 預設行動值 2.5、限值 5 m/s²；點數 = 2 × a² × 小時，行動值為 100 點、限值為 400 點。
 */
export interface VibTool {
    id: string;
    name: string;
    /** 振動值（三軸合成，m/s²） */
    magnitude: number;
}
export interface VibUse {
    tool: string;
    name: string;
    magnitude: number;
    /** 扳機時間（分） */
    minutes: number;
}
export type VibLevel = 'ok' | 'action' | 'over';
export interface VibResult {
    /** A(8)，取兩位小數 */
    a8: number;
    /** 暴露點數，取整數 */
    points: number;
    totalMinutes: number;
    level: VibLevel;
}
export interface VibRecord {
    id: string;
    at: number;
    worker: string;
    uses: VibUse[];
    a8: number;
    points: number;
    level: VibLevel;
    by?: string;
}
export type VibRejectKind = 'noWorker' | 'noUse';
/** 某工具使用一段時間的點數 */
export declare function vibPoints(magnitude: number, minutes: number): number;
/** 合計 A(8) 與點數 */
export declare function vibExposure(uses: readonly Pick<VibUse, 'magnitude' | 'minutes'>[], eav?: number, elv?: number): VibResult;
/** 目前 A(8) 下，再用某工具幾分鐘會到 limit（已到為 0；振動值無效為 Infinity） */
export declare function vibMinutesLeft(magnitude: number, currentA8: number, limit: number): number;
/** 記錄前檢查 */
export declare function checkVibRecord(worker: string, uses: readonly Pick<VibUse, 'magnitude' | 'minutes'>[]): VibRejectKind | null;
/** 下一個紀錄編號：HAV-年月日-流水號 */
export declare function nextVibId(records: readonly VibRecord[], at?: number): string;
