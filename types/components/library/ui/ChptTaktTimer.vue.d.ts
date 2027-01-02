/**
 * ChptTaktTimer（CHPT 主題） - 節拍計時
 *
 * 產線工站：每一件都在跟節拍時間賽跑。大字倒數這一件還剩多久，快到時變黃、超過變紅；
 * 做完按「完成一件」（或接腳踏開關、感測器呼叫 complete()）就換下一件。
 * - 顯示完成數 / 計畫數、依已生產時間算出的超前 / 落後件數、上一件與平均週期時間
 * - 暫停（休息、換線）期間不算時間，也不算進「應該完成幾件」
 * - 超過節拍時報讀一次（sound 時嗶一聲）；完成計畫數時送 target 事件
 * - 時間以 performance.now() 計算，分頁在背景也不會算錯
 */
interface ChptTaktTimerProps {
    /** 節拍時間（秒）；可用 taktTime(可用秒數, 需求數) 算 */
    takt: number;
    /** 計畫數量 */
    target?: number;
    /** 完成數（v-model）；給了會從這個數接著數 */
    modelValue?: number;
    /** 用掉節拍的這個比例時變黃，預設 0.8 */
    warnAt?: number;
    /** 超過節拍與完成時的提示音 */
    sound?: boolean;
    size?: 'md' | 'lg';
    label?: string;
    disabled?: boolean;
}
type State = 'idle' | 'running' | 'paused';
declare function start(): void;
declare function complete(): void;
declare function pause(): void;
declare function resume(): void;
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptTaktTimerProps, {
    start: typeof start;
    complete: typeof complete;
    pause: typeof pause;
    resume: typeof resume;
    reset: typeof reset;
    state: import("vue").Ref<State, State>;
    count: import("vue").Ref<number, number>;
    cycles: import("vue").ShallowRef<number[], number[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    pause: () => any;
    reset: () => any;
    target: (count: number) => any;
    over: (count: number) => any;
    start: () => any;
    "update:modelValue": (count: number) => any;
    complete: (cycleMs: number, count: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptTaktTimerProps> & Readonly<{
    onPause?: (() => any) | undefined;
    onReset?: (() => any) | undefined;
    onTarget?: ((count: number) => any) | undefined;
    onOver?: ((count: number) => any) | undefined;
    onStart?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((count: number) => any) | undefined;
    onComplete?: ((cycleMs: number, count: number) => any) | undefined;
}>, {
    disabled: boolean;
    target: number;
    label: string;
    size: "md" | "lg";
    modelValue: number;
    warnAt: number;
    sound: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
