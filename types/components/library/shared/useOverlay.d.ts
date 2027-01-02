import { type Ref } from 'vue';
/**
 * useOverlay — 浮層（Modal / Drawer / Popconfirm）共用的無障礙行為
 *
 * 集中處理四件原本各元件各自為政、或根本沒做的事：
 *
 * 1. **Escape 一次只關一層**
 *    原本每個 Modal 實例各自綁 document 的 keydown，開三個視窗按一次 Escape
 *    會三個一起關。改為一個堆疊，只有最上層會關。
 *    浮層裡的控制項先用：展開的下拉選單、編輯中的格子、圖表的選取，按 Escape 先收掉它們，
 *    沒有人用掉才關浮層。控制項用 preventDefault() 或 stopPropagation() 表示「這次我用掉了」。
 *
 * 2. **焦點陷阱**
 *    Tab / Shift+Tab 只在浮層內循環，不會跑到背後的頁面。
 *
 * 3. **焦點歸還**
 *    開啟前記住觸發的元素，關閉後把焦點還回去 —— 否則鍵盤使用者關掉視窗後
 *    焦點會掉回 <body>，得從頭 Tab 一次。觸發的元素已經不在了（在視窗裡確認刪除那一列）
 *    就交給旁邊的，見 useKeepFocus；浮層裡的按鈕按了不見（上一步、下一步）也留在浮層裡。
 *
 * 4. **背景捲動鎖**
 *    以引用計數處理巢狀浮層，最後一個關閉時才還原，並補上捲軸寬度避免版面跳動。
 *
 * 初始焦點的順序：內容裡標了 autofocus / data-autofocus 的元素 → options.initialFocus →
 * 標了 data-overlay-body 的區塊（內容、頁尾）裡第一個可聚焦元素 → 整個浮層第一個可聚焦元素 → 浮層本身。
 * 有 data-overlay-body 時，表單對話框會直接聚焦第一個欄位，而不是標題列的關閉鈕。
 *
 * 用法：
 * ```ts
 * const panelRef = useTemplateRef<HTMLElement>('panel')
 * useOverlay(() => props.modelValue, panelRef, {
 *   onEscape: () => handleClose(),
 *   closeOnEscape: () => props.closable,
 * })
 * ```
 */
export interface UseOverlayOptions {
    /** 按下 Escape、裡面沒有控制項用掉、且本浮層位於最上層時呼叫 */
    onEscape?: () => void;
    /** 是否允許 Escape 關閉（每次按鍵即時求值） */
    closeOnEscape?: () => boolean;
    /** 是否鎖住背景捲動 */
    lockScroll?: boolean;
    /** Tab / Shift+Tab 是否困在浮層內 */
    trapFocus?: boolean;
    /**
     * 開啟時把焦點移進浮層、關閉時還回觸發元素。
     * 預設跟 trapFocus 相同；非模態的浮層（例如沒有遮罩的工作視窗）設 true + trapFocus: false
     */
    moveFocus?: boolean;
    /** 開啟後要自動聚焦的元素；未提供則聚焦浮層內第一個可聚焦元素 */
    initialFocus?: () => HTMLElement | null | undefined;
}
export declare function useOverlay(isOpen: () => boolean, container: Ref<HTMLElement | null | undefined>, options?: UseOverlayOptions): void;
export default useOverlay;
