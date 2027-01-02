import type { OfflineQueueItem, UseOfflineQueueReturn } from '../shared/useOfflineQueue';
/**
 * ChptSyncQueue（CHPT 主題） - 離線佇列狀態
 *
 * 頁首的雲朵按鈕，搭配 useOfflineQueue：徽章是還沒送出的筆數，點開列出每一筆的狀態。
 * - 圖示：全部已上傳 / 待上傳 / 上傳中（旋轉，減少動態時不轉）/ 離線 / 有失敗（紅色）
 * - 等待重試的顯示倒數秒數，可以按重試提前送；失敗的顯示原因，可重試或移除（移除要在同一列再確認一次）
 * - 「立即上傳」「全部重試」「清除失敗項目」
 * - 有新的失敗時報讀；離線期間累積的資料全部送出後報讀「已全部送出」
 */
export type SyncQueueSource = Pick<UseOfflineQueueReturn<unknown>, 'pendingCount' | 'failedCount' | 'flushing' | 'online' | 'flush' | 'retry' | 'remove' | 'clearFailed'> & {
    items: {
        readonly value: readonly OfflineQueueItem<unknown>[];
    };
};
interface ChptSyncQueueProps {
    /** useOfflineQueue() 的回傳值 */
    queue: SyncQueueSource;
    /** 每一筆顯示的名稱；預設用 enqueue 時的 label，沒有時「第 N 筆」 */
    itemLabel?: (item: OfflineQueueItem<unknown>, index: number) => string;
    /** 按鈕的無障礙名稱（預設依狀態：「離線中，3 筆待上傳」） */
    label?: string;
    /** 佇列是空的而且在線時隱藏按鈕 */
    hideWhenEmpty?: boolean;
    /** 徽章上限 */
    max?: number;
    width?: string;
    maxHeight?: string;
    placement?: 'bottom-end' | 'bottom-start' | 'bottom';
    /** 失敗、全部送出時報讀 */
    announce?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptSyncQueueProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptSyncQueueProps> & Readonly<{}>, {
    label: string;
    max: number;
    width: string;
    placement: "bottom-end" | "bottom-start" | "bottom";
    maxHeight: string;
    itemLabel: (item: OfflineQueueItem<unknown>, index: number) => string;
    hideWhenEmpty: boolean;
    announce: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
