/**
 * useAnnouncer / announce — 讓螢幕閱讀器念出一段訊息
 *
 * 畫面上的變化，看得到的人一眼就知道，用螢幕閱讀器的人卻聽不到：
 * 「已加入 3 筆」「篩選後剩 12 筆」「儲存失敗」「已切換到第 2 頁」。
 * 這裡提供全域共用的報讀區（live region），任何地方呼叫 announce() 就會念出來，
 * 不用每個元件自己放一個隱藏的 aria-live 區塊。
 *
 * - polite（預設）：等目前念的告一段落再念；assertive：立刻打斷，只用在錯誤、警報
 * - 同一段文字連續報讀也會再念一次（先清空再寫入）
 * - 很短時間內的多次呼叫合併成一次報讀，不會互相蓋掉
 * - 念完一段時間後清空，不會被瀏覽模式讀到舊訊息
 * - 有開啟的對話框（aria-modal）時，報讀區暫時移進對話框裡 —— 部分螢幕閱讀器會忽略對話框外面的內容；
 *   有元素全螢幕時移進那個元素，外面的都念不到
 * - 沒有 document（SSR）時什麼都不做
 *
 * ```ts
 * const { announce } = useAnnouncer()
 * announce(`已加入 ${n} 筆工單`)
 * announce('儲存失敗：網路中斷', { politeness: 'assertive' })
 * ```
 */
export type AnnouncePoliteness = 'polite' | 'assertive';
export interface AnnounceOptions {
    /** 預設 polite；assertive 會打斷目前的報讀，只用在錯誤、警報 */
    politeness?: AnnouncePoliteness;
    /** 念完多久後清空（毫秒），預設 7000；0 = 不清空 */
    clearAfter?: number;
}
export interface UseAnnouncerReturn {
    announce: (message: string, options?: AnnounceOptions) => void;
    /** 立刻清空報讀區（例如離開頁面時） */
    clear: () => void;
}
export declare function announce(message: string, options?: AnnounceOptions): void;
export declare function clearAnnouncements(): void;
export declare function useAnnouncer(): UseAnnouncerReturn;
