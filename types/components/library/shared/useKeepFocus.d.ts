/**
 * useKeepFocus — 用鍵盤操作時，焦點不會不見
 *
 * 「刪除」「清除選取」「開始」這類按鈕，按下去之後自己就不見了。瀏覽器會把焦點丟掉：
 * 看不出現在在哪裡，螢幕閱讀器回到頁首，在外層聽按鍵的（Esc 取消、方向鍵）也收不到。
 *
 * - 按了之後不見了：焦點交給原本位置上的那一個。換成別的按鈕就是它，刪掉一列是下一列的同一顆，
 *   刪的是最後一列就往前一個；整塊換掉時是新內容的第一個。還在載入的（aria-busy）等好了再交；
 *   裡面已經沒有可以按的了，就停在元件上，接著按 Tab 從這裡往後走
 * - 從選單、確認視窗按的也一樣：關掉後焦點回到開啟它的按鈕，那一列接著不見了就交給下一列
 * - 順序變了（排序、上移下移）：焦點還在同一個項目
 * - 沒有按、資料更新時自己不見了：停在原本的位置（下一列；選單、工具列、圖是整個外框），方向鍵從這裡接著走到旁邊的。
 *   不放在按得下去的東西上，剛好按下去的 Enter 才不會按到別的一筆
 *
 * 只在用鍵盤按的時候做：手機上不會因此跳出螢幕鍵盤，用滑鼠的人按空白鍵捲頁面時也不會按到東西。
 * 剛交過去的 0.4 秒內，按著不放或連著按的 Enter、空白鍵不算，不會連下一列一起刪掉；
 * 用手指、滑鼠連點兩下的也一樣，見 v-tap-guard。
 * 元件自己接著移動焦點（移到輸入框、還給開啟的按鈕）時以它為準。
 *
 * 掃描槍也是鍵盤，但不是有人在用鍵盤操作：掃描送的 Enter 不算按下，也不會按到剛交過去的按鈕。
 * 全頁都在等掃描（useScanListener）時不交給輸入框，不然下一筆會打進數量裡。
 *
 * ```ts
 * useKeepFocus()                                  // 整個元件
 * useKeepFocus(() => tabList.value)               // 只管自己的這一塊：裡面有別人的內容，或是傳送到別處的面板
 * useKeepFocus(undefined, { siblings: true })     // 按了之後整個元件不見的（標籤的 ✕）：交給旁邊另一個同樣的
 * useKeepFocus(() => region.value, { back: true }) // 裡面都關掉了（通知）：回到進來之前的那一個
 * ```
 */
export interface KeepFocusOptions {
    /** 整個元件不見了時，交給同一個容器裡同一種的下一個（一排標籤、一疊提示）；沒有了就回到進來之前的那一個 */
    siblings?: boolean;
    /** 裡面都沒有了時，回到進來之前的那一個 */
    back?: boolean;
    /** 搬動時中間的 blur、focus 不讓元件裡面的知道，見 holdFocus */
    quiet?: boolean;
    /**
     * 圖表用：方向鍵只移動焦點，不像頁籤還會選取。原本那一個不見了、停在整張圖上時直接走到旁邊的，
     * 不先讓圖處理：掛在整張圖上的，記的那一個已經不在了，會從頭開始
     */
    movesOnly?: boolean;
}
/**
 * 打開對話框時呼叫，記住是從哪裡開的；關掉時呼叫回傳的函式，把焦點還回去。
 * 那一個已經不在了（在對話框裡確認刪除）就交給旁邊的
 */
export declare function markPlace(): () => void;
/**
 * 元件自己決定把焦點交給誰（條件都取消了，回到搜尋框）：剛交過去時按著不放的 Enter 一樣不算
 * @internal
 */
export declare function giveFocus(el: HTMLElement): void;
/**
 * 記住 root 裡面有焦點的那一個；搬動完後呼叫回傳的函式，把焦點放回去
 * @param quiet 中間的 blur、focus 不讓 root 裡面的知道
 */
export declare function holdFocus(root: Element | null, quiet?: boolean): () => void;
/** @param part 只管元件裡的這一塊；沒給時是整個元件 */
export declare function useKeepFocus(part?: () => Element | null | undefined, { siblings, back, quiet, movesOnly }?: KeepFocusOptions): void;
