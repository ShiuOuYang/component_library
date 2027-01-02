/**
 * useIdle — 偵測使用者閒置（可跨分頁同步）
 *
 * 滑鼠、鍵盤、觸控、滾輪在 timeout 毫秒內都沒有動作時 idle 變 true，一有動作就變回 false。
 *
 * - 跨分頁：同一個 sync 名稱的分頁用 BroadcastChannel 互報活動（沒有 BroadcastChannel 時退回 localStorage 的
 *   storage 事件）。在 A 分頁操作，B 分頁也不會判定閒置 —— 避免使用者還在用，另一個分頁卻把他登出。
 * - 計時用「下一個到期時間」的 setTimeout，不是每秒輪詢；活動只更新時間戳（有節流），不重排計時器。
 * - 分頁切回前景時立刻重算一次（背景分頁的計時器會被瀏覽器延後）；切回前景本身不算活動，
 *   離開太久回來的人照樣是閒置。
 * - pause()：暫停「本分頁」的活動偵測（例如閒置提醒對話框開著時，滑鼠晃過去不該自動延長），
 *   其他分頁傳來的活動與計時照常。
 *
 * 用法：
 * ```ts
 * const { idle, lastActive, reset } = useIdle({ timeout: 10 * 60_000, sync: 'app' })
 * watch(idle, (v) => v && lockScreen())
 * ```
 */
import { type Ref } from 'vue';
export interface UseIdleOptions {
    /** 幾毫秒沒動作算閒置（預設 15 分鐘） */
    timeout?: number;
    /** 跨分頁同步的名稱；false 不同步（預設 'default'） */
    sync?: string | false;
    /** 算活動的事件 */
    events?: string[];
    /** 活動節流（毫秒）：這段時間內的多次活動只記一次、只廣播一次（預設 1000） */
    throttle?: number;
    /** 一開始就啟用（預設 true）；false 時呼叫 start() 才開始 */
    immediate?: boolean;
}
export interface UseIdleReturn {
    /** 是否已閒置 */
    idle: Readonly<Ref<boolean>>;
    /** 最後一次活動的時間（epoch 毫秒；含其他分頁的活動） */
    lastActive: Readonly<Ref<number>>;
    /** 是否暫停本分頁的活動偵測 */
    paused: Readonly<Ref<boolean>>;
    /** 當作有活動：重設計時、通知其他分頁 */
    reset: () => void;
    /** 暫停本分頁的活動偵測（計時與其他分頁的活動照常） */
    pause: () => void;
    /** 恢復本分頁的活動偵測 */
    resume: () => void;
    /** 開始（immediate: false 時用） */
    start: () => void;
    /** 停止：移除所有監聽與計時 */
    stop: () => void;
}
export declare const IDLE_DEFAULT_EVENTS: string[];
export declare function useIdle(options?: UseIdleOptions): UseIdleReturn;
