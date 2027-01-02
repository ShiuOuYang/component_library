/**
 * 防呆驗證（ChptErrorProofCheck）：每班開工前，用已知的 OK 樣品與 NG 樣品（紅兔子）測試每個防呆裝置：
 * OK 樣品要能通過、NG 樣品要被擋下，兩個都對才算這個裝置「本班已驗證」。
 *
 * 只看 since（本班開始時間）之後的紀錄；同一種樣品以最後一次結果為準，可以重測。
 * 所有函式都是純函式。
 */
export type ErrorProofSample = 'ok' | 'ng';
export interface ErrorProofDevice {
    id: string;
    /** 裝置名稱，例如「螺絲浮高感測」 */
    name: string;
    /** 站別或位置 */
    station?: string;
    /** 要驗證的樣品；預設 OK 與 NG 都要 */
    samples?: ErrorProofSample[];
}
export interface ErrorProofRecord {
    deviceId: string;
    sample: ErrorProofSample;
    /** 裝置判定是否正確：OK 樣品通過、NG 樣品被擋下為 true */
    correct: boolean;
    /** 時間（epoch 毫秒） */
    at: number;
    operator?: string;
}
/** pending 本班還沒測、partial 測了一部分、verified 都正確、failed 有一種樣品判錯 */
export type ErrorProofStatus = 'pending' | 'partial' | 'verified' | 'failed';
export interface ErrorProofDeviceState {
    status: ErrorProofStatus;
    /** 每種樣品本班最後一次的紀錄 */
    last: Partial<Record<ErrorProofSample, ErrorProofRecord>>;
}
export declare function deviceSamples(device: ErrorProofDevice): ErrorProofSample[];
export declare function errorProofState(device: ErrorProofDevice, records: readonly ErrorProofRecord[], since?: number): ErrorProofDeviceState;
export interface ErrorProofSummary {
    total: number;
    verified: number;
    failed: number;
    /** 還沒驗證完（pending + partial） */
    pending: number;
    /** 全部裝置都驗證通過 */
    ready: boolean;
}
export declare function summarizeErrorProof(devices: readonly ErrorProofDevice[], records: readonly ErrorProofRecord[], since?: number): ErrorProofSummary;
/** 今天 0 點（本地時間），當作沒有班別資訊時的預設 since */
export declare function startOfDay(now?: number): number;
