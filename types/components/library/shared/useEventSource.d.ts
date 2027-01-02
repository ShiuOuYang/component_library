/**
 * useEventSource — 伺服器推播（Server-Sent Events）
 *
 * 適合「伺服器單向一直推」的情境：長時間作業的進度、報表產生狀態、通知、AI 逐字輸出。
 * 不需要從瀏覽器送訊息時，比 WebSocket 簡單（一般 HTTP、可以走既有的認證 Cookie 與反向代理）。
 *
 * 比直接 new EventSource 多做的事：
 * - 斷線用指數退避重連（1、2、4… 秒，上限 maxDelay），連上後歸零；伺服器回錯誤狀態碼時
 *   瀏覽器會直接放棄，這裡會繼續重試（retries 次）
 * - 重連時帶上最後收到的事件 id（lastEventIdParam 指定的網址參數），伺服器可以從那裡補送
 *   （瀏覽器自己的重連會帶 Last-Event-ID 標頭，但重新 new EventSource 時不會）
 * - 具名事件：events 列出要聽的事件名稱，或用 on(name, handler) 隨時加；重連後自動重新掛上
 * - json：data 自動 JSON.parse（失敗時給原字串）
 * - 斷網時暫停、恢復連線馬上連；closeWhenHidden 時分頁在背景太久先斷線，回前景再連
 * - url 可以是 ref：改變時換連線；null 表示不連
 * - 元件卸載（scope 結束）時關閉
 *
 * ```ts
 * const sse = useEventSource(() => `/api/jobs/${jobId.value}/events`, {
 *   json: true,
 *   events: ['progress', 'done'],
 *   onEvent: (name, data) => {
 *     if (name === 'progress') percent.value = data.percent
 *     if (name === 'done') sse.close()
 *   },
 * })
 * // sse.status：connecting / open / reconnecting / paused / closed
 * ```
 */
import { type MaybeRefOrGetter, type Ref } from 'vue';
export type EventSourceStatus = 'connecting' | 'open' | 'reconnecting' | 'paused' | 'closed';
export type EventSourcePauseReason = 'offline' | 'hidden' | null;
export interface EventSourceReconnectOptions {
    /** 最多重連幾次（連上後歸零），預設不限 */
    retries?: number;
    /** 第一次重連的延遲（毫秒），之後每次加倍，預設 1000 */
    delay?: number;
    /** 延遲上限（毫秒），預設 30 秒 */
    maxDelay?: number;
}
/** 最小的 EventSource 介面（方便測試或換成支援自訂標頭的實作） */
export interface EventSourceLike {
    readonly readyState: number;
    onopen: ((this: EventSourceLike, ev: Event) => unknown) | null;
    onmessage: ((this: EventSourceLike, ev: MessageEvent) => unknown) | null;
    onerror: ((this: EventSourceLike, ev: Event) => unknown) | null;
    addEventListener(type: string, listener: (ev: MessageEvent) => void): void;
    removeEventListener(type: string, listener: (ev: MessageEvent) => void): void;
    close(): void;
}
export interface UseEventSourceOptions<T = unknown> {
    /** 建立時馬上連線，預設 true */
    immediate?: boolean;
    /** 跨網域時帶 Cookie */
    withCredentials?: boolean;
    /** 要聽的具名事件（`event: progress`）；預設只有沒有名字的 message */
    events?: readonly string[];
    /** data 自動 JSON.parse（失敗時給原字串），預設 false */
    json?: boolean;
    /** 自動重連，預設 true */
    reconnect?: boolean | EventSourceReconnectOptions;
    /** 重連時把最後的事件 id 放在這個網址參數，例如 'lastEventId'；預設不帶 */
    lastEventIdParam?: string;
    /** 斷網時暫停、恢復連線馬上重連，預設 true */
    pauseWhenOffline?: boolean;
    /** 分頁在背景超過這麼久（毫秒）就斷線，回前景再連；0 = 不斷，預設 0 */
    closeWhenHidden?: number;
    /** 自訂 EventSource 類別（測試、模擬資料、或可帶認證標頭的實作） */
    EventSource?: new (url: string, init?: {
        withCredentials?: boolean;
    }) => EventSourceLike;
    onOpen?: () => void;
    /** 沒有名字的 message 事件 */
    onMessage?: (data: T, event: MessageEvent) => void;
    /** 所有事件（包括具名事件），name 為事件名稱（沒有名字的是 'message'） */
    onEvent?: (name: string, data: T, event: MessageEvent) => void;
    onError?: (event: Event) => void;
}
export interface UseEventSourceReturn<T = unknown> {
    status: Readonly<Ref<EventSourceStatus>>;
    /** 最後一筆資料（json 時是解析後的值） */
    data: Readonly<Ref<T | null>>;
    /** 最後一筆資料的事件名稱 */
    event: Readonly<Ref<string | null>>;
    /** 最後收到的事件 id */
    lastEventId: Readonly<Ref<string>>;
    /** 最後一次錯誤事件；連上後清空 */
    error: Readonly<Ref<Event | null>>;
    /** 這一輪已經重連幾次（連上後歸零） */
    retries: Readonly<Ref<number>>;
    /** 下一次重連的時間（epoch 毫秒）；沒排程時 null */
    nextRetryAt: Readonly<Ref<number | null>>;
    pausedBy: Readonly<Ref<EventSourcePauseReason>>;
    /** 聽某個具名事件；回傳取消函式 */
    on: (name: string, handler: (data: T, event: MessageEvent) => void) => () => void;
    open: () => void;
    /** 關閉，不再自動重連 */
    close: () => void;
    /** 立刻重新連線 */
    reconnect: () => void;
}
export declare function useEventSource<T = unknown>(url: MaybeRefOrGetter<string | URL | null | undefined>, options?: UseEventSourceOptions<T>): UseEventSourceReturn<T>;
export default useEventSource;
