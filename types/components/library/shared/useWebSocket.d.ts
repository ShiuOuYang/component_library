/**
 * useWebSocket — 即時連線（設備狀態、警報推播、看板即時數字）
 *
 * 比直接 new WebSocket 多做的事：
 * - 斷線自動重連：間隔 1 秒、2 秒、4 秒…（最多 maxDelay），連上後歸零；手動 close() 不重連
 * - 心跳：定時送 ping，pongTimeout 內沒收到任何訊息就當作斷線重連
 *   （網路默默斷掉時瀏覽器常常要很久才發 close，畫面會一直停在舊資料）
 * - 斷網時暫停、恢復連線馬上重連；closeWhenHidden 時分頁在背景太久先斷線，切回來再連
 * - 斷線期間 send 的訊息先暫存，連上後依序送出
 * - url 可以是 ref：改變時換連線；null 表示不連
 * - 元件卸載（scope 結束）時關閉連線、清掉計時器
 *
 * ```ts
 * const ws = useWebSocket(() => `wss://mes.example.com/machines/${line.value}`, {
 *   json: true,
 *   heartbeat: { interval: 20_000 },
 *   onMessage: (msg) => applyUpdate(msg),
 * })
 * ws.send({ type: 'subscribe', machine: 'SMT-01' }) // 物件自動 JSON.stringify
 * // ws.status：connecting / open / reconnecting / paused / closed
 * ```
 */
import { type MaybeRefOrGetter, type Ref } from 'vue';
export type WebSocketStatus = 'connecting' | 'open' | 'reconnecting' | 'paused' | 'closed';
export type WebSocketPauseReason = 'offline' | 'hidden' | null;
export type WebSocketData = Parameters<WebSocket['send']>[0];
export interface WebSocketReconnectOptions {
    /** 最多重連幾次（連上後歸零），預設不限 */
    retries?: number;
    /** 第一次重連的延遲（毫秒），之後每次加倍，預設 1000 */
    delay?: number;
    /** 延遲上限（毫秒），預設 30 秒 */
    maxDelay?: number;
}
export interface WebSocketHeartbeatOptions {
    /** 送出的內容，預設 'ping' */
    message?: string | (() => WebSocketData);
    /** 多久送一次（毫秒），預設 30 秒 */
    interval?: number;
    /** 送出後多久沒收到任何訊息就重連（毫秒），預設 10 秒 */
    pongTimeout?: number;
    /** 伺服器的回應內容；收到時不當成一般訊息（不更新 data、不呼叫 onMessage），預設 'pong' */
    pong?: string | ((data: unknown) => boolean);
}
export interface UseWebSocketOptions<T = unknown> {
    /** 建立時馬上連線，預設 true */
    immediate?: boolean;
    protocols?: string | string[];
    /** 自動重連，預設 true */
    reconnect?: boolean | WebSocketReconnectOptions;
    /** 心跳，預設關閉 */
    heartbeat?: boolean | WebSocketHeartbeatOptions;
    /** 收到的文字訊息自動 JSON.parse（解析失敗時給原字串），預設 false */
    json?: boolean;
    /** 斷網時暫停、恢復連線馬上重連，預設 true */
    pauseWhenOffline?: boolean;
    /** 分頁在背景超過這麼久（毫秒）就斷線，回前景再連；0 = 不斷，預設 0 */
    closeWhenHidden?: number;
    /** 斷線期間 send 的訊息暫存，連上後送出（最多 100 筆，超過丟掉最舊的），預設 true */
    buffer?: boolean;
    /** 自訂 WebSocket 類別（測試、模擬資料、或包了認證的實作） */
    WebSocket?: new (url: string | URL, protocols?: string | string[]) => WebSocket;
    onOpen?: (ws: WebSocket) => void;
    onMessage?: (data: T, event: MessageEvent) => void;
    onClose?: (event: CloseEvent) => void;
    onError?: (event: Event) => void;
}
export interface UseWebSocketReturn<T = unknown> {
    status: Readonly<Ref<WebSocketStatus>>;
    /** 最後一則訊息（json 時是解析後的值） */
    data: Readonly<Ref<T | null>>;
    /** 最後一次錯誤事件；連上後清空 */
    error: Readonly<Ref<Event | null>>;
    /** 這一輪已經重連幾次（連上後歸零） */
    retries: Readonly<Ref<number>>;
    /** 下一次重連的時間（epoch 毫秒）；沒排程時 null */
    nextRetryAt: Readonly<Ref<number | null>>;
    /** 暫停原因：斷網、在背景；沒暫停時 null */
    pausedBy: Readonly<Ref<WebSocketPauseReason>>;
    /** 目前的 WebSocket */
    ws: Readonly<Ref<WebSocket | null>>;
    /** 送出；物件會 JSON.stringify。已連線送出回傳 true，暫存或丟掉回傳 false */
    send: (data: WebSocketData | object) => boolean;
    /** 連線（已連上或連線中時不動作） */
    open: () => void;
    /** 關閉，不再自動重連 */
    close: (code?: number, reason?: string) => void;
    /** 立刻重新連線（例如「重新連線」按鈕） */
    reconnect: () => void;
}
export declare function useWebSocket<T = unknown>(url: MaybeRefOrGetter<string | URL | null | undefined>, options?: UseWebSocketOptions<T>): UseWebSocketReturn<T>;
export default useWebSocket;
