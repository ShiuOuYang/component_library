/**
 * useStorage — 存在瀏覽器（localStorage / sessionStorage）的響應式狀態
 *
 * 記住使用者的偏好、草稿、最近選的產線…重新整理不會不見：
 * ```ts
 * const { state: prefs } = useStorage('mes:prefs', { density: 'comfortable', pageSize: 20 }, { mergeDefaults: true })
 * prefs.value.pageSize = 50 // 自動寫回 localStorage
 *
 * const { state: line } = useStorage('mes:line', 'SMT-1')           // 字串原樣存
 * const { state: draft, reset } = useStorage('wo:draft', {}, { storage: 'session', debounce: 500 })
 * ```
 * - 型別由預設值推斷：字串原樣存、數字 / 布林轉字串、Date 存 ISO、Map / Set / 物件 / 陣列存 JSON；也可以自己給 serializer
 * - 同一個 key 在其他分頁改了會同步過來（storage 事件）；同一頁多個 useStorage 用同一個 key 也會互相同步
 * - 讀不到、資料壞掉、validate 不合格時用預設值，不會丟錯；私密瀏覽或空間滿了寫不進去時 error 會告訴你
 * - 沒存過的時候不寫入預設值（storage 保持乾淨），改成和預設值不同才寫
 * - version + migrate：資料格式改版時把舊資料轉成新格式（沒有版本的舊資料當作第 0 版）
 * - ttl：存多久後失效（毫秒），每次寫入重新計時
 * - key 可以是 ref / getter（例如依登入者切換），換 key 時先把尚未寫入的變更寫到舊 key，再讀新 key
 */
import { type MaybeRefOrGetter, type Ref } from 'vue';
/** 和 Storage 相同的最小介面（可以傳自己的實作，例如記憶體儲存） */
export interface StorageLike {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}
export interface StorageSerializer<T> {
    read: (raw: string) => T;
    write: (value: T) => string;
}
export type StorageErrorType = 'unavailable' | 'quota' | 'read' | 'write';
export interface StorageError {
    type: StorageErrorType;
    cause?: unknown;
}
export interface UseStorageOptions<T> {
    /** 存在哪裡：'local'（預設）、'session' 或自訂的 StorageLike */
    storage?: 'local' | 'session' | StorageLike;
    /** 自訂讀寫格式；不給就依預設值的型別推斷 */
    serializer?: StorageSerializer<T>;
    /** 存的物件缺少欄位時用預設值補上（物件才有效；給函式可以自己合併） */
    mergeDefaults?: boolean | ((stored: T, defaults: T) => T);
    /** 檢查讀到的資料；回傳 false 就用預設值 */
    validate?: (value: unknown) => boolean;
    /** 資料格式版本；和存的版本不同時呼叫 migrate，沒有 migrate 就用預設值 */
    version?: number;
    /** 把舊版資料轉成新版（from = 舊版本，沒有版本的舊資料是 0） */
    migrate?: (data: unknown, from: number) => T;
    /** 存多久後失效（毫秒）；每次寫入重新計時 */
    ttl?: number;
    /** 物件內部變更也寫入（預設 true） */
    deep?: boolean;
    /** 延遲寫入（毫秒）；頻繁變更（拖曳、打字）時用。離開頁面或元件卸載時會立刻寫入 */
    debounce?: number;
    /** 監聽其他分頁的變更（預設 true） */
    syncTabs?: boolean;
    /** 沒存過時也把預設值寫進去（預設 false） */
    writeDefaults?: boolean;
    /** 讀寫失敗時呼叫 */
    onError?: (error: StorageError) => void;
}
export interface UseStorageReturn<T> {
    /** 目前的值；改它就會寫回 storage */
    state: Ref<T>;
    /** 最後一次讀寫的錯誤；成功後清掉 */
    error: Readonly<Ref<StorageError | null>>;
    /** storage 裡有這個 key（不是只有預設值） */
    stored: Readonly<Ref<boolean>>;
    /** 回到預設值並刪掉 storage 裡的資料 */
    reset: () => void;
    /** 立刻寫入延遲中的變更 */
    flush: () => void;
    /** 重新從 storage 讀取 */
    reload: () => void;
    /** 停止監聽（卸載時會自動呼叫） */
    stop: () => void;
}
/** 依預設值的型別挑讀寫格式 */
export declare function inferSerializer<T>(defaults: T): StorageSerializer<T>;
export declare function useStorage<T>(key: MaybeRefOrGetter<string>, defaults: T, options?: UseStorageOptions<T>): UseStorageReturn<T>;
export default useStorage;
