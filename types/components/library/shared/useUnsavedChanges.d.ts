import { type ComputedRef, type MaybeRefOrGetter } from 'vue';
/**
 * useUnsavedChanges（CHPT 主題） - 未儲存變更的離開提醒
 *
 * 表單改到一半就關分頁、按瀏覽器上一頁或點側欄換頁，修改就全沒了。這個 composable：
 * - 比較目前的值與「上次儲存時」的值（深比較），得到 dirty
 * - dirty 時關閉 / 重新整理分頁 → 瀏覽器內建的「確定要離開嗎？」（beforeunload）
 * - dirty 時切換路由 → 用 useConfirm 問「離開 / 留下」（有 ChptConfirmHost 時），沒有時退回 window.confirm
 * - 同一頁只改 query / hash（例如篩選條件同步到網址）預設不攔
 * - 頁面上同時有多個表單 dirty，只問一次
 *
 * ```ts
 * const form = reactive({ name: '', qty: 0 })
 * const { dirty, markSaved, confirmLeave } = useUnsavedChanges(() => form)
 *
 * async function save() {
 *   await api.save(form)
 *   markSaved()          // 以目前的值當新的基準
 * }
 * // 關抽屜、切頁籤這類不是路由的「離開」：
 * async function closeDrawer() {
 *   if (await confirmLeave()) open.value = false
 * }
 * ```
 */
export interface UseUnsavedChangesOptions {
    /** 自己判斷是否有未儲存變更（給了就不做深比較） */
    isDirty?: () => boolean;
    /** 暫時關閉提醒（例如唯讀模式） */
    enabled?: MaybeRefOrGetter<boolean>;
    /** 關閉 / 重新整理分頁時提醒，預設 true */
    beforeUnload?: boolean;
    /** 切換路由時提醒（需要 vue-router），預設 true */
    router?: boolean;
    /** 只改 query / hash、路徑相同時不提醒，預設 true */
    ignoreSamePath?: boolean;
    /** 對話框標題 / 說明 / 按鈕文字（預設取語系） */
    title?: string;
    message?: string;
    leaveText?: string;
    stayText?: string;
    /** 自訂詢問方式；回傳 true 表示可以離開 */
    confirm?: () => boolean | Promise<boolean>;
    /** 使用者確認離開後呼叫（例如清掉草稿） */
    onLeave?: () => void;
}
export interface UseUnsavedChangesReturn {
    /** 是否有未儲存變更 */
    dirty: ComputedRef<boolean>;
    /** 以目前的值當作新的「已儲存」基準 */
    markSaved: () => void;
    /** 沒有變更直接回 true；有變更時詢問，使用者選離開才回 true */
    confirmLeave: () => Promise<boolean>;
    /** 執行 fn 期間不攔（例如刪除後導回列表、儲存後跳頁） */
    bypass: <T>(fn: () => T | Promise<T>) => Promise<T>;
}
/** @internal */
export declare function snapshot<T>(value: T): T;
/** @internal */
export declare function isSame(a: unknown, b: unknown): boolean;
export declare function useUnsavedChanges(source?: MaybeRefOrGetter<unknown>, options?: UseUnsavedChangesOptions): UseUnsavedChangesReturn;
export default useUnsavedChanges;
