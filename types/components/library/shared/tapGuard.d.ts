/**
 * v-tap-guard — 連點兩下，第二下不會按到剛換上來的東西
 *
 * 「上鎖」按下去，同一個位置就換成「解鎖」；刪掉一筆之後清單往上補，手指底下變成別人的那一筆；
 * 按「刪除」跳出來的確認視窗，「確定」剛好在手指底下。戴著手套多碰了一下，第二下就按到了，
 * 而且畫面一閃就過，看不出來。
 *
 * 第一下放開之後 0.3 秒內又按在同一個地方，而剛才按的那一個已經不在那裡：
 * 還來不及看到換成什麼，不是要按它，這一下不算（不會按到、不會勾選，也不會跳出螢幕鍵盤）。
 *
 * - 一直按同一顆（＋、－、下一頁）、很快地按旁邊的另一顆（數字鍵盤）照常
 * - 用滑鼠時要是連點兩下（系統設定的速度）才算
 * - 鍵盤、掃描槍、程式送的（element.click()、單元測試）不受影響；鍵盤連著按由 useKeepFocus 處理
 *
 * 呼叫 useKeepFocus 的元件、ChptButton 與組件庫的對話框已經有了，自己寫的才要加：
 *
 * ```html
 * <ul v-tap-guard> … </ul>                      裡面的按鈕按了會不見、會換位置
 * <button v-tap-guard.text>開始</button>         還是同一顆，字變了（開始 → 停止、清空 → 再按一次清空）也算換掉
 * <button v-tap-guard="false">✕</button>        本來就會連著按：一個接一個關掉的標籤
 * ```
 */
import type { ObjectDirective } from 'vue';
interface TapWatch {
    down: (event: PointerEvent) => void;
    mousedown: (event: MouseEvent) => void;
    click: (event: MouseEvent) => void;
    dblclick: (event: MouseEvent) => void;
}
/** 記住上一下，擋掉不算的那一下；分開來是為了測試 */
export declare function createTapWatch(): TapWatch;
/** 裡面的按鈕按了會不見、會換位置；useKeepFocus 用的 */
export declare function guardTaps(el: Element): void;
export declare const vTapGuard: ObjectDirective<HTMLElement, boolean | undefined, 'text'>;
export {};
