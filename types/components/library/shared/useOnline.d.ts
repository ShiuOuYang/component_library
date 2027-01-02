/**
 * useOnline — 網路連線狀態
 *
 * 瀏覽器的 navigator.onLine 只在「完全沒網路」時可靠：顯示 false 時一定斷線，
 * 顯示 true 卻可能連得上 Wi-Fi 但出不去（公司防火牆、飯店登入頁、伺服器掛了）。
 * 給 pingUrl 時會實際打一次健康檢查確認：
 * - online / offline 事件、分頁切回前景時立刻檢查
 * - 之後每 interval 毫秒檢查一次（分頁在背景時暫停）
 * - 回應 2xx 才算連得上；逾時（timeout）、網路錯誤、非 2xx 都算斷線
 * pingUrl 請用同源的輕量端點（例如 /api/health），跨網域需要 CORS。
 *
 * 用法：
 * ```ts
 * const { online, check } = useOnline({ pingUrl: '/api/health' })
 * watch(online, (ok) => ok && flushPendingQueue())
 * ```
 */
import { type Ref } from 'vue';
export interface UseOnlineOptions {
    /** 健康檢查網址；不給就只看 navigator.onLine 與 online / offline 事件 */
    pingUrl?: string;
    /** 健康檢查間隔（毫秒，預設 30 秒；0 只在事件與手動 check 時檢查） */
    interval?: number;
    /** 單次健康檢查逾時（毫秒，預設 5 秒） */
    timeout?: number;
    /** 健康檢查的 HTTP 方法（預設 HEAD） */
    method?: 'HEAD' | 'GET';
}
export interface UseOnlineReturn {
    /** 是否連得上 */
    online: Readonly<Ref<boolean>>;
    /** 正在做健康檢查 */
    checking: Readonly<Ref<boolean>>;
    /** 最後一次狀態改變的時間（epoch 毫秒） */
    since: Readonly<Ref<number>>;
    /** 立刻檢查一次；回傳是否連得上 */
    check: () => Promise<boolean>;
    /** 停止所有監聽與輪詢 */
    stop: () => void;
}
export declare function useOnline(options?: UseOnlineOptions): UseOnlineReturn;
