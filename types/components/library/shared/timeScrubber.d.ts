/**
 * 時間軸回放（ChptTimeScrubber）的時間計算
 *
 *   - 播放：每一格畫面依經過的真實時間 × 倍速往前推；到範圍結尾時停止（或從頭循環）
 *   - 事件標記：上一個 / 下一個事件
 *   - 鍵盤步進：依總長度挑一個好讀的單位（1 秒、10 秒、1 分、5 分…）
 */
export interface TimelineEvent {
    /** 發生時間 */
    time: string | number | Date;
    label: string;
    /** 顏色（任何 CSS 顏色）；不給時依 severity */
    color?: string;
    severity?: 'critical' | 'major' | 'minor' | 'info';
    id?: string | number;
}
export declare const toMs: (t: string | number | Date | null | undefined) => number | null;
export declare const clampTime: (t: number, lo: number, hi: number) => number;
/**
 * 往前推 dtMs 真實時間 × speed 倍：
 *   - 到 hi 時：loop 回到 lo，否則停在 hi 並回傳 ended
 */
export declare function advance(t: number, dtMs: number, speed: number, lo: number, hi: number, loop?: boolean): {
    t: number;
    ended: boolean;
};
/** 上一個（dir = −1）/ 下一個（dir = 1）事件的時間；沒有時為 null。差不到 eps 毫秒的算同一點 */
export declare function adjacentEvent(times: number[], t: number, dir: 1 | -1, eps?: number): number | null;
/** 鍵盤步進：總長度約 1/100、取一個好讀的單位 */
export declare function niceStep(spanMs: number): number;
/** 把時間對齊到 step 的倍數（從 origin 算起） */
export declare const snap: (t: number, step: number, origin?: number) => number;
