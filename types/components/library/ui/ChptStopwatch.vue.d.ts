/**
 * ChptStopwatch（CHPT 主題） - 碼表／工時量測
 *
 * 現場量測作業週期時間：按「開始」，每完成一次按「分段」（按鈕取得焦點後用空白鍵連按就好），
 * 下方即時算出平均、標準差、最快、最慢；有標準時間（target）時標出超過的那幾次。
 *
 * - v-model:laps：每段的毫秒數（可以接回已存的紀錄）
 * - maxLaps：量到幾次自動停止（例如量 10 個週期）
 * - 量錯的那一筆可以刪掉；「複製結果」是 TSV，貼到 Excel 一格一格
 * - 每次分段會以 announce() 報讀時間
 */
export type StopwatchStatus = 'idle' | 'running' | 'paused';
interface ChptStopwatchProps {
    /** 每段的時間（ms），v-model:laps */
    laps?: readonly number[];
    /** 標準時間（ms）；超過的分段標成紅色 */
    target?: number;
    /** 量到幾段自動停止 */
    maxLaps?: number;
    /** 秒的小數位數（0–3） */
    precision?: number;
    size?: 'sm' | 'md' | 'lg';
    /** 群組名稱（螢幕閱讀器），預設「碼表」 */
    label?: string;
    disabled?: boolean;
}
declare function start(): void;
declare function pause(): void;
declare function resume(): void;
declare function lap(): void;
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptStopwatchProps, {
    start: typeof start;
    pause: typeof pause;
    resume: typeof resume;
    lap: typeof lap;
    reset: typeof reset;
    status: import("vue").Ref<StopwatchStatus, StopwatchStatus>;
    /** 目前的累計時間（ms） */
    elapsed: import("vue").Ref<number, number>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    pause: (elapsed: number) => any;
    reset: () => any;
    start: () => any;
    complete: (laps: number[]) => any;
    "update:laps": (laps: number[]) => any;
    lap: (ms: number, n: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptStopwatchProps> & Readonly<{
    onPause?: ((elapsed: number) => any) | undefined;
    onReset?: (() => any) | undefined;
    onStart?: (() => any) | undefined;
    onComplete?: ((laps: number[]) => any) | undefined;
    "onUpdate:laps"?: ((laps: number[]) => any) | undefined;
    onLap?: ((ms: number, n: number) => any) | undefined;
}>, {
    disabled: boolean;
    target: number;
    label: string;
    precision: number;
    size: "sm" | "md" | "lg";
    laps: readonly number[];
    maxLaps: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
