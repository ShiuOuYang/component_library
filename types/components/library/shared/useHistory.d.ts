/**
 * useHistory — 復原 / 重做
 *
 * 記錄一個 ref 的變化，可以一步步復原、重做：
 * ```ts
 * const layout = ref({ items: [...] })
 * const { undo, redo, canUndo, canRedo, batch, undoLabel } = useHistory(layout, { capacity: 50, debounce: 400, hotkeys: true })
 *
 * batch(() => { layout.value.items.splice(i, 3) }, '刪除 3 個元件')   // 多個變更算一步，並帶名稱
 * // 按鈕：<button :disabled="!canUndo" @click="undo">復原 {{ undoLabel }}</button>
 * ```
 * - 每次變更存一份複本（預設 structuredClone，不支援時用 JSON）；內容沒變（例如改了又改回來）不記錄
 * - debounce：連續變更（打字、拖曳）停下來才記成一步
 * - 復原之後再改，後面的「重做」紀錄就丟掉
 * - capacity：最多記幾步，超過丟掉最舊的
 * - hotkeys：Ctrl+Z 復原、Ctrl+Shift+Z / Ctrl+Y 重做（Mac 用 ⌘）；焦點在輸入框時交給瀏覽器（復原打的字）
 * - 只在元件裡用時會隨元件卸載自動停止
 */
import { type ComputedRef, type Ref } from 'vue';
export interface HistoryEntry<T> {
    snapshot: T;
    /** 這一步的名稱（batch / commit 給的），用來顯示「復原：刪除 3 個元件」 */
    label?: string;
    /** 記錄時間（epoch 毫秒） */
    at: number;
}
export interface UseHistoryOptions<T> {
    /** 最多記幾步（預設 100） */
    capacity?: number;
    /** 連續變更停下來多久（毫秒）才記成一步；0 = 每次變更都記（預設） */
    debounce?: number;
    /** 物件內部變更也記錄（預設 true） */
    deep?: boolean;
    /** 複製一份快照 */
    clone?: (value: T) => T;
    /** 比較兩個值是否相同（相同就不記）；預設比 JSON */
    isEqual?: (a: T, b: T) => boolean;
    /** 註冊 Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y（預設 false） */
    hotkeys?: boolean;
    /** 不自動記錄，只在呼叫 commit() 時記（預設 false） */
    manual?: boolean;
}
export interface UseHistoryReturn<T> {
    /** 所有紀錄（最舊在前）；目前狀態是 history[position] */
    history: Readonly<Ref<readonly HistoryEntry<T>[]>>;
    /** 目前在第幾步 */
    position: Readonly<Ref<number>>;
    canUndo: ComputedRef<boolean>;
    canRedo: ComputedRef<boolean>;
    /** 下一次復原會復原哪一步的名稱 */
    undoLabel: ComputedRef<string | undefined>;
    /** 下一次重做會重做哪一步的名稱 */
    redoLabel: ComputedRef<string | undefined>;
    undo: () => boolean;
    redo: () => boolean;
    /** 把目前狀態記成一步（manual 模式、或想立刻記錄時）；內容沒變就不記 */
    commit: (label?: string) => boolean;
    /** 執行 fn 裡的所有變更算一步 */
    batch: (fn: () => void, label?: string) => void;
    /** 清空紀錄，以目前狀態為起點 */
    clear: () => void;
    /** 暫停 / 恢復自動記錄（例如從伺服器重新載入資料時） */
    pause: () => void;
    resume: () => void;
    /** 停止記錄與快捷鍵 */
    stop: () => void;
}
export declare function useHistory<T>(source: Ref<T>, options?: UseHistoryOptions<T>): UseHistoryReturn<T>;
export default useHistory;
