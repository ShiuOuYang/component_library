import { type MaybeRefOrGetter, type Ref } from 'vue';
/**
 * useKioskMode — 現場平板模式
 *
 * 工站平板、報工機、看板電視：開機後就停在同一個畫面，作業員不該（也不小心）跳出去。
 * - 全螢幕 + 螢幕常亮（Screen Wake Lock）
 * - 擋掉瀏覽器「上一頁」（手勢、實體返回鍵、Alt+←）：留在原頁並通知 onBlocked('back')
 * - 擋掉長按 / 右鍵選單、雙指縮放與 Ctrl + 滾輪 / Ctrl + +/- 縮放、F5 / Ctrl+R 重新整理、長按選取文字
 * - 關掉分頁或重新整理時跳出瀏覽器的確認
 *
 * enter() 要在使用者操作（點擊、按鍵）當下呼叫，瀏覽器才允許全螢幕；之後使用者按 Esc 離開全螢幕時，
 * 模式仍然開著，`fullscreenLost` 會變成 true，畫面上要給一個「回到全螢幕」的按鈕（ChptKioskMode 會處理）。
 *
 * 瀏覽器本身的限制擋不掉：Home 鍵、切換 App、通知列、Ctrl+W 關分頁。要完全鎖住請搭配作業系統的
 * 「引導式存取」（iPad）、「螢幕固定」（Android）或 Chrome 的 kiosk 啟動參數。
 */
export type KioskBlock = 'back' | 'contextMenu' | 'zoom' | 'reload';
export interface UseKioskModeOptions {
    /** 進入時全螢幕，預設 true */
    fullscreen?: MaybeRefOrGetter<boolean>;
    /** 螢幕常亮，預設 true */
    keepAwake?: MaybeRefOrGetter<boolean>;
    /** 擋上一頁，預設 true */
    blockBack?: MaybeRefOrGetter<boolean>;
    /** 擋長按 / 右鍵選單，預設 true */
    blockContextMenu?: MaybeRefOrGetter<boolean>;
    /** 擋縮放，預設 true */
    blockZoom?: MaybeRefOrGetter<boolean>;
    /** 擋 F5 / Ctrl+R，並在關閉、重新整理時要求確認，預設 true */
    blockReload?: MaybeRefOrGetter<boolean>;
    /** 不能長按選取文字（輸入框不受影響），預設 true */
    blockSelection?: MaybeRefOrGetter<boolean>;
    /** 擋下了某個操作 */
    onBlocked?: (kind: KioskBlock) => void;
}
export interface UseKioskModeReturn {
    /** 平板模式開著 */
    active: Readonly<Ref<boolean>>;
    /** 全螢幕中 */
    isFullscreen: Readonly<Ref<boolean>>;
    /** 應該全螢幕（fullscreen 開著、瀏覽器支援）卻不是：要顯示「回到全螢幕」 */
    fullscreenLost: Readonly<Ref<boolean>>;
    /** 螢幕常亮中 */
    awake: Readonly<Ref<boolean>>;
    /** 瀏覽器能全螢幕（iPhone 不行） */
    fullscreenSupported: boolean;
    /** 進入（要在使用者操作當下呼叫）；回傳是否成功全螢幕（沒有要全螢幕時為 true） */
    enter: () => Promise<boolean>;
    /** 回到全螢幕（要在使用者操作當下呼叫） */
    resumeFullscreen: () => Promise<boolean>;
    /** 離開 */
    exit: () => Promise<void>;
}
export declare function useKioskMode(options?: UseKioskModeOptions): UseKioskModeReturn;
