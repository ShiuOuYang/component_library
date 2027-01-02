/**
 * useAutosave — 自動儲存（草稿、設定頁、長表單）
 *
 * ```ts
 * const form = reactive({ title: '', note: '' })
 * const autosave = useAutosave(() => form, (value, { signal }) => api.saveDraft(id, value, { signal }))
 * // <ChptSaveStatus :state="autosave" />
 * ```
 * - 停止編輯 `debounce` 毫秒後儲存；一直打字時最久 `maxWait` 毫秒也會存一次
 * - 一次只送一個請求；儲存中又有變更，存完再送最新的一版（中間版本直接略過）
 * - 內容跟上次存的一樣就不送（深比較，改回原值不算變更）
 * - 失敗自動重試 `retries` 次（間隔 2、4、8 秒…），仍失敗就停在 error，等使用者按「重試」或再次修改
 * - 離線時不送，恢復連線後立刻補存
 * - 還有沒存的變更時離開頁面會提醒（`guardUnload`）；元件卸載時把沒存的變更送出去（`flushOnDispose`）
 */
import { type ComputedRef, type MaybeRefOrGetter, type Ref, type WatchSource } from 'vue';
export type AutosaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error' | 'offline';
export interface UseAutosaveOptions {
    /** 停止變更後多久儲存（毫秒），預設 1000 */
    debounce?: number;
    /** 連續變更時最久多久一定儲存一次（毫秒），預設 10000；0 表示不限制 */
    maxWait?: number;
    /** 失敗後自動重試幾次，預設 3 */
    retries?: number;
    /** 第一次重試的等待時間（毫秒），之後每次加倍，預設 2000 */
    retryDelay?: number;
    /** 是否啟用（例如唯讀模式時關掉） */
    enabled?: MaybeRefOrGetter<boolean>;
    /** 有沒存的變更時，關閉或重新整理頁面要不要提醒，預設 true */
    guardUnload?: boolean;
    /** 卸載時把沒存的變更送出去，預設 true */
    flushOnDispose?: boolean;
    /** 比較用的序列化；預設 JSON.stringify */
    serialize?: (value: unknown) => string;
    onSaved?: (value: unknown) => void;
    onError?: (error: unknown) => void;
}
export interface UseAutosaveReturn {
    status: ComputedRef<AutosaveStatus>;
    /** 有還沒存成功的變更 */
    dirty: ComputedRef<boolean>;
    saving: Readonly<Ref<boolean>>;
    /** 最後一次存成功的時間（ms） */
    lastSavedAt: Readonly<Ref<number | null>>;
    error: Readonly<Ref<unknown>>;
    online: Readonly<Ref<boolean>>;
    /** 立刻儲存（略過等待）；回傳是否成功（沒有變更時回傳 true） */
    flush: () => Promise<boolean>;
    /** 失敗後手動重試 */
    retry: () => Promise<boolean>;
    /** 把目前內容當成「已儲存」（例如剛從伺服器載入、或使用者放棄變更） */
    reset: () => void;
}
/** ChptSaveStatus 的 state：直接傳 useAutosave 的回傳值，或自己組（欄位可以是 ref 或一般值） */
export interface SaveStatusSource {
    status: AutosaveStatus | Readonly<Ref<AutosaveStatus>>;
    lastSavedAt?: number | null | Readonly<Ref<number | null>>;
    error?: unknown;
    retry?: () => unknown;
}
export declare function useAutosave<T>(source: WatchSource<T> | (() => T), save: (value: T, context: {
    signal: AbortSignal;
}) => unknown, options?: UseAutosaveOptions): UseAutosaveReturn;
export default useAutosave;
