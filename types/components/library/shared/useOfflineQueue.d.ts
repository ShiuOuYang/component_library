import { type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue';
/**
 * useOfflineQueue — 離線佇列：斷線時先存起來，連上後依序送出
 *
 * 現場的平板、掃描站常常走到收訊不好的角落：報工、掃描、點檢結果送不出去時不能讓作業員重打一次。
 * enqueue() 把要送的資料放進佇列，連線時由 send() 依序送出：
 *
 * - storageKey：存在 localStorage，重新整理、關掉分頁、當機後都還在（payload 必須能 JSON 序列化）
 * - 依序送出（ordered，預設）：前一筆暫時失敗時後面的先等，不會亂序；永久失敗的移到「失敗」區，不擋後面
 * - 暫時失敗（網路錯誤、5xx、逾時）自動重試，間隔倍增（retryDelay → maxRetryDelay），超過 maxAttempts 才算失敗
 * - 永久失敗（預設是 4xx，408 / 425 / 429 除外）不重試，留給使用者看原因、重試或移除
 * - 多個分頁共用同一個 storageKey 時，用 Web Locks 確保只有一個分頁在送；其他分頁的清單即時同步
 * - 同一個 key 的資料還沒送出時，新的取代舊的（例如同一台設備的狀態只要送最新的）
 *
 * 每一筆有唯一的 id：請把它當成 Idempotency-Key 送給後端 —— 送出後還沒收到回應就斷線、
 * 或分頁當機時，下次會再送一次，後端要能認出重複的請求。
 */
export type OfflineQueueStatus = 'pending' | 'sending' | 'failed';
export interface OfflineQueueItem<T = unknown> {
    /** 唯一 id（建議當成 Idempotency-Key） */
    id: string;
    payload: T;
    /** 顯示用的名稱（「報工 WO-0917 × 20」） */
    label?: string;
    /** 去重用的 key：還沒送出的同 key 資料會被新的取代 */
    key?: string;
    /** 加入時間（epoch ms） */
    createdAt: number;
    /** 已嘗試次數 */
    attempts: number;
    status: OfflineQueueStatus;
    /** 最早可以再送的時間（epoch ms）；0 表示馬上可以送 */
    nextAttemptAt: number;
    /** 最近一次失敗的原因 */
    error?: string;
}
export interface OfflineQueueEnqueueOptions {
    label?: string;
    key?: string;
}
export interface UseOfflineQueueOptions<T> {
    /** 實際送出；丟錯（或回傳 rejected promise）代表失敗 */
    send: (payload: T, item: Readonly<OfflineQueueItem<T>>) => unknown;
    /** 存在 localStorage 的 key；不給時只存在記憶體 */
    storageKey?: string;
    /** 是否連線；預設看 navigator.onLine 與 online / offline 事件（可傳 useOnline().online） */
    online?: MaybeRefOrGetter<boolean>;
    /** 最多嘗試幾次（含第一次），預設 8 */
    maxAttempts?: number;
    /** 第一次重試的間隔（ms），之後倍增，預設 2000 */
    retryDelay?: number;
    /** 重試間隔上限（ms），預設 60000 */
    maxRetryDelay?: number;
    /** 是否為不必重試的錯誤；預設：status 為 4xx（408 / 425 / 429 除外） */
    isPermanentError?: (error: unknown) => boolean;
    /** 依序送出：前一筆暫時失敗時後面的先等。預設 true */
    ordered?: boolean;
    /** 加入、恢復連線時自動送出，預設 true */
    autoFlush?: boolean;
    /** 送出成功 */
    onSent?: (item: Readonly<OfflineQueueItem<T>>, result: unknown) => void;
    /** 變成失敗（永久錯誤或用完重試次數） */
    onFailed?: (item: Readonly<OfflineQueueItem<T>>, error: unknown) => void;
}
export interface UseOfflineQueueReturn<T = unknown> {
    /** 佇列內容（依加入順序） */
    items: Readonly<Ref<readonly OfflineQueueItem<T>[]>>;
    /** 待送出（含送出中） */
    pendingCount: ComputedRef<number>;
    failedCount: ComputedRef<number>;
    /** 正在送 */
    flushing: Readonly<Ref<boolean>>;
    online: ComputedRef<boolean>;
    /** 加入佇列，回傳 id */
    enqueue: (payload: T, options?: OfflineQueueEnqueueOptions) => string;
    /** 立刻嘗試送出（離線時不做事）；等待中的重試也會提前 */
    flush: () => Promise<void>;
    /** 把失敗（不給 id 時是全部失敗與等待重試中的）改回待送出並送出 */
    retry: (id?: string) => Promise<void>;
    remove: (id: string) => void;
    clearFailed: () => void;
    clear: () => void;
    /** 停止監聽與計時器（scope 結束時自動呼叫） */
    stop: () => void;
}
/** 預設的永久錯誤判斷：有 status（或 response.status）且為 4xx，408 / 425 / 429 除外 */
export declare function isClientError(error: unknown): boolean;
/** 第 attempts 次失敗後要等多久 */
export declare function offlineRetryDelay(attempts: number, base?: number, max?: number): number;
export declare function useOfflineQueue<T = unknown>(options: UseOfflineQueueOptions<T>): UseOfflineQueueReturn<T>;
