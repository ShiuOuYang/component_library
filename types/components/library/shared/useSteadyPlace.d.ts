/**
 * useSteadyPlace — 點選之後上面冒出東西，手指底下的內容不移位
 *
 * 選取一項之後，上方才出現工具列、「已選 N 筆」、最近使用。版面窄的時候它們自己佔一行，底下整塊往下推：
 * 接著要點的第二項不在原來的地方，連點兩下的第二下也點到別的東西。
 * 這裡在按下的時候先量位置，畫面更新後移了多少就把捲動補回多少（上面的內容往上長）。
 * 內容比畫面短、沒得捲的時候補不了；整天按同一顆按鈕的元件（碼錶、計數）要直接把那一行的位置留著。
 * @internal
 */
import { type WatchSource } from 'vue';
/** 記下 el 現在的位置；畫面更新後（nextTick）呼叫回傳的函式，移了多少就捲回多少 */
export declare function holdPlace(el: Element | null | undefined): () => void;
/**
 * @param target 要留在原位的那一塊（圖、表格本體）。只有在它裡面按的才補：從別處清除選取時，正在看的是別處
 * @param source 變了之後上面可能多一行的狀態（選取、已選筆數）
 */
export declare function useSteadyPlace(target: () => HTMLElement | null | undefined, source: WatchSource): void;
