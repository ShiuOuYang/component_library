/**
 * useBackgroundJobs — 背景作業（匯出、批次匯入、報表產生…）
 *
 * 使用者按下「匯出 10 萬筆」之後不必盯著轉圈圈：作業交給作業中心在背景跑，
 * 使用者可以繼續操作、換頁，進度與結果集中在 ChptJobCenter 顯示。
 *
 * - 同時執行數量有上限（concurrency），其餘排隊
 * - run(ctx) 收到 AbortSignal 與 progress(值, 訊息)；取消時 signal 觸發，作業立刻標示為已取消
 *   （即使 run 沒理會 signal，之後的結果也會被忽略）
 * - 失敗 / 取消的作業可以重試（用同一個 run 重新排隊）
 * - 完成的作業保留最近 keepFinished 筆，可個別移除或「清除已完成」
 * - 作業中心是應用程式層級的：通常在根元件 createJobCenter + provideJobCenter；
 *   沒有 provide 時 useBackgroundJobs() 回傳全域共用的一個
 *
 * ```ts
 * const jobs = useBackgroundJobs()
 * jobs.start({
 *   title: '匯出 3 月工單',
 *   run: async ({ signal, progress }) => {
 *     for (let page = 1; page <= 10; page++) {
 *       await fetchPage(page, { signal })
 *       progress(page * 10, `第 ${page} / 10 頁`)
 *     }
 *     return url
 *   },
 *   onSuccess: (url) => download(url),
 * })
 * ```
 */
import { type ComputedRef } from 'vue';
export type BackgroundJobStatus = 'queued' | 'running' | 'success' | 'error' | 'cancelled';
export interface BackgroundJobContext {
    /** 取消時觸發；把它傳給 fetch 等可以中斷的 API */
    signal: AbortSignal;
    /** 回報進度：0–100（null = 不確定進度），可附一段說明 */
    progress: (value: number | null, message?: string) => void;
}
export interface BackgroundJobOptions<R = unknown> {
    title: string;
    run: (ctx: BackgroundJobContext) => R | Promise<R>;
    /** 自訂 id；同 id 的作業還在跑時不會重複開始，直接回傳該 id */
    id?: string;
    /** 一開始的說明文字 */
    message?: string;
    /** 可以取消，預設 true */
    cancellable?: boolean;
    /** 失敗 / 取消後可以重試，預設 true */
    retryable?: boolean;
    /** 附帶資料（例如完成後要下載的檔名），ChptJobCenter 的 actions 插槽拿得到 */
    meta?: Record<string, any>;
    onSuccess?: (result: R, job: BackgroundJob<R>) => void;
    onError?: (error: unknown, job: BackgroundJob<R>) => void;
}
export interface BackgroundJob<R = unknown> {
    readonly id: string;
    readonly title: string;
    readonly status: BackgroundJobStatus;
    /** 0–100；null 表示不確定進度 */
    readonly progress: number | null;
    readonly message: string;
    readonly error: unknown;
    readonly result: R | undefined;
    readonly cancellable: boolean;
    readonly retryable: boolean;
    readonly meta: Record<string, any>;
    /** 建立 / 開始 / 結束時間（epoch 毫秒） */
    readonly createdAt: number;
    readonly startedAt: number | null;
    readonly finishedAt: number | null;
}
export interface JobCenterOptions {
    /** 同時執行幾個，預設 2 */
    concurrency?: number;
    /** 保留幾筆已結束的作業（超過時移除最舊的），預設 20 */
    keepFinished?: number;
}
export interface JobCenter {
    /** 所有作業，新的在前 */
    readonly jobs: readonly BackgroundJob[];
    /** 排隊中 + 執行中的數量 */
    readonly activeCount: ComputedRef<number>;
    /** 執行中作業的平均進度（0–100）；都沒有確定進度時 null */
    readonly overallProgress: ComputedRef<number | null>;
    start: <R>(options: BackgroundJobOptions<R>) => string;
    cancel: (id: string) => void;
    retry: (id: string) => void;
    /** 移除一筆已結束的作業 */
    dismiss: (id: string) => void;
    clearFinished: () => void;
    get: (id: string) => BackgroundJob | undefined;
}
export declare const isJobFinished: (job: Pick<BackgroundJob, "status">) => boolean;
export declare function createJobCenter(options?: JobCenterOptions): JobCenter;
/** 在根元件（或某個區塊）提供作業中心；子元件的 useBackgroundJobs() 拿到這一個 */
export declare function provideJobCenter(center?: JobCenter): JobCenter;
/** 取得作業中心：有 provide 用 provide 的，否則用全域共用的一個 */
export declare function useBackgroundJobs(): JobCenter;
