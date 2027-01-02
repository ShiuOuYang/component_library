/**
 * useBroadcast / useTabLeader — 同一個網站的多個分頁互相溝通
 *
 * 現場常常同時開好幾個分頁（看板、工單、警報），這兩個工具處理分頁之間的協調：
 *
 * useBroadcast(name)：在同名頻道的分頁之間傳訊息
 * - 一個分頁登出，其他分頁也跟著登出；在 A 分頁改了工單，B 分頁的清單重新整理
 * - 用 BroadcastChannel；沒有時退回 localStorage 的 storage 事件（資料要能 JSON 化）
 * - 收到的訊息附上 meta：來源分頁 id 與時間
 * - 只送到「其他」分頁（同一分頁的其他 useBroadcast 不保證收到）；要存起來、重新整理後還在的狀態用 useStorage
 *
 * useTabLeader(name)：在同名的分頁中選出一個「負責的」分頁
 * - 開了五個看板分頁，警報聲只響一次、輪詢只跑一份
 * - 用 Web Locks：負責的分頁關掉（或 release）時自動交給下一個分頁
 * - 瀏覽器不支援時每個分頁都當自己是負責的（行為和沒用一樣，不會沒人負責）
 *
 * ```ts
 * const auth = useBroadcast<{ type: 'logout' }>('mes:auth', {
 *   onMessage: (msg) => msg.type === 'logout' && router.push('/login'),
 * })
 * auth.post({ type: 'logout' })
 *
 * const { isLeader } = useTabLeader('mes:alarm-sound')
 * watch(alarm, (a) => isLeader.value && playSound(a))
 * ```
 */
import { type Ref } from 'vue';
export interface BroadcastMeta {
    /** 送出訊息的分頁 id */
    from: string;
    /** 送出時間（epoch 毫秒） */
    at: number;
}
/** 和 BroadcastChannel 相同的最小介面（測試或自訂傳輸用） */
export interface BroadcastChannelLike {
    postMessage(message: unknown): void;
    addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
    removeEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
    close(): void;
}
export interface UseBroadcastOptions<T> {
    /** 收到其他分頁的訊息 */
    onMessage?: (data: T, meta: BroadcastMeta) => void;
    /** 自訂 BroadcastChannel 類別；傳 null 強制使用 localStorage 後備 */
    BroadcastChannel?: (new (name: string) => BroadcastChannelLike) | null;
}
export interface UseBroadcastReturn<T> {
    /** 最後收到的訊息 */
    data: Readonly<Ref<T | null>>;
    meta: Readonly<Ref<BroadcastMeta | null>>;
    /** 是否有可用的傳輸方式（BroadcastChannel 或 localStorage） */
    supported: boolean;
    /** 送給其他分頁 */
    post: (data: T) => void;
    /** 再加一個接收者；回傳取消函式 */
    on: (handler: (data: T, meta: BroadcastMeta) => void) => () => void;
    /** 關閉頻道（scope 結束時自動關閉） */
    close: () => void;
}
/** 這個分頁的 id（同一分頁內的 useBroadcast / useTabLeader 共用） */
export declare const tabId: string;
export declare function useBroadcast<T = unknown>(name: string, options?: UseBroadcastOptions<T>): UseBroadcastReturn<T>;
/** Web Locks 的最小介面 */
export interface LockManagerLike {
    request(name: string, options: {
        signal?: AbortSignal;
    }, callback: (lock: unknown) => Promise<unknown>): Promise<unknown>;
}
export interface UseTabLeaderOptions {
    /** 成為 / 不再是負責的分頁時呼叫 */
    onChange?: (isLeader: boolean) => void;
    /** 自訂 LockManager（測試用）；預設 navigator.locks */
    locks?: LockManagerLike | null;
}
export interface UseTabLeaderReturn {
    /** 這個分頁是不是負責的 */
    isLeader: Readonly<Ref<boolean>>;
    /** 瀏覽器支援 Web Locks（不支援時 isLeader 一律 true） */
    supported: boolean;
    /** 放棄負責（交給下一個分頁），也不再排隊；scope 結束時自動呼叫 */
    release: () => void;
}
export declare function useTabLeader(name: string, options?: UseTabLeaderOptions): UseTabLeaderReturn;
