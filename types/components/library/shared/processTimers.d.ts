/**
 * 製程計時（ChptProcessTimers）：烤箱、固化、靜置、回溫等多個槽位同時計時。
 *
 * 只存開始時間、暫停時間點與暫停累計，剩餘時間每次用「現在」算：
 * 分頁在背景被降頻、平板休眠醒來、重新整理後接回 v-model，時間都還是對的。
 * 所有函式都回傳新的物件，不改動傳入的資料。
 */
export interface ProcessTimer {
    id: string;
    /** 槽位名稱（例如「烤箱 1」） */
    label: string;
    /** 預設時間（毫秒）；開始時沒指定就用這個 */
    duration?: number;
    /** 這一次要計多久（開始時決定，毫秒） */
    target?: number | null;
    /** 開始時間（epoch 毫秒）；null 為閒置 */
    startedAt?: number | null;
    /** 暫停的時間點；null 為沒有暫停 */
    pausedAt?: number | null;
    /** 之前暫停的總長（毫秒） */
    pausedTotal?: number;
    /** 到點後已確認（停止重複提醒） */
    acknowledged?: boolean;
    /** 這一次放的東西（批號、工單） */
    note?: string;
}
export type ProcessTimerState = 'idle' | 'running' | 'paused' | 'done';
/** 已經計了多久（扣掉暫停） */
export declare function timerElapsed(t: ProcessTimer, now: number): number;
/** 還剩多久；逾時為負數 */
export declare function timerRemaining(t: ProcessTimer, now: number): number;
export declare function timerState(t: ProcessTimer, now: number): ProcessTimerState;
export interface StartTimerOptions {
    /** 這一次要計多久（毫秒）；沒給用 duration */
    duration?: number;
    note?: string;
    now?: number;
}
export declare function startTimer(t: ProcessTimer, options?: StartTimerOptions): ProcessTimer;
export declare function pauseTimer(t: ProcessTimer, now?: number): ProcessTimer;
export declare function resumeTimer(t: ProcessTimer, now?: number): ProcessTimer;
/** 回到閒置（停止或取出） */
export declare function resetTimer(t: ProcessTimer): ProcessTimer;
export declare function acknowledgeTimer(t: ProcessTimer): ProcessTimer;
/** 毫秒 → 「1:05:09」或「05:09」（逾時的負數取絕對值） */
export declare function formatTimerClock(ms: number): string;
