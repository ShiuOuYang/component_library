/**
 * usePolling — 定時重新抓資料（看板自動更新）
 *
 * 比 setInterval 多做的事：
 * - 不重疊：上一次還沒回來不會再發；間隔從「上一次完成」開始算
 * - 分頁在背景時暫停，切回前景時若已經過了間隔就馬上更新
 * - 斷線時暫停，恢復連線時馬上更新
 * - 失敗時拉長間隔重試（間隔 × 2、× 4 … 最多 maxBackoff），成功後恢復
 * - 停止 / 元件卸載時 abort 進行中的請求（fn 會拿到 AbortSignal）
 *
 * 用法：
 * ```ts
 * const interval = ref(30_000)       // 0 = 關閉自動更新
 * const { refresh, lastUpdated, loading, error } = usePolling((signal) => load(signal), { interval })
 * ```
 */
import { type MaybeRefOrGetter, type Ref } from 'vue';
export type PollingPauseReason = 'hidden' | 'offline' | 'manual' | null;
export interface UsePollingOptions {
    /** 間隔（毫秒）；0 或負數 = 不自動更新（仍可手動 refresh） */
    interval: MaybeRefOrGetter<number>;
    /** 開始時先抓一次，預設 true */
    immediate?: boolean;
    /** 分頁在背景時暫停，預設 true */
    pauseWhenHidden?: boolean;
    /** 斷線時暫停，預設 true */
    pauseWhenOffline?: boolean;
    /** 失敗後下一次間隔的上限（毫秒），預設 5 分鐘；設 0 不退避 */
    maxBackoff?: number;
    /** 每次成功後呼叫 */
    onSuccess?: (result: unknown) => void;
    /** 每次失敗後呼叫（被 abort 的不算） */
    onError?: (error: unknown) => void;
}
export interface UsePollingReturn {
    /** 立刻抓一次（正在抓就回傳同一個 Promise）；成功回傳 true */
    refresh: () => Promise<boolean>;
    /** 手動暫停 / 繼續自動更新 */
    pause: () => void;
    resume: () => void;
    /** 停止一切（卸載時自動呼叫） */
    stop: () => void;
    loading: Readonly<Ref<boolean>>;
    /** 最後一次成功的時間（epoch 毫秒） */
    lastUpdated: Readonly<Ref<number | null>>;
    /** 最後一次的錯誤；成功後清空 */
    error: Readonly<Ref<unknown>>;
    /** 連續失敗次數 */
    failures: Readonly<Ref<number>>;
    /** 下一次自動更新的時間（epoch 毫秒）；沒排程時 null */
    nextAt: Readonly<Ref<number | null>>;
    /** 暫停原因：背景、斷線、手動；沒暫停時 null */
    pausedBy: Readonly<Ref<PollingPauseReason>>;
}
/** 失敗 n 次後的下一次間隔 */
export declare function backoffDelay(interval: number, failures: number, max: number): number;
export declare function usePolling(fn: (signal: AbortSignal | undefined) => unknown, options: UsePollingOptions): UsePollingReturn;
export default usePolling;
