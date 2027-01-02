/**
 * ChptCountdown（CHPT 主題） - 倒數計時
 *
 * 保養倒數、換線倒數、報名截止：給目標時間（value），顯示剩餘時間。
 *
 * - 以「目標時間 − 現在」計算，不是每秒遞減一個計數器：分頁在背景被瀏覽器降頻、
 *   或電腦休眠醒來後，顯示的時間仍然正確
 * - format：'HH:mm:ss'、'D 天 HH:mm:ss'、'mm:ss' …（D / HH / mm / ss / SSS 會被取代）
 * - 剩餘時間少於 warningThreshold 時變紅
 * - 到期送出 finish 事件，並報讀一次 finishedText
 */
interface ChptCountdownProps {
    /** 目標時間（Date、毫秒時間戳或可被 Date 解析的字串） */
    value: Date | number | string;
    title?: string;
    format?: string;
    /** 剩餘毫秒少於此值時顯示為警示色 */
    warningThreshold?: number;
    finishedText?: string;
    size?: 'sm' | 'md' | 'lg';
    /** 更新間隔（ms）；格式含毫秒時自動改用較短間隔 */
    interval?: number;
}
declare var __VLS_1: {
    parts: {
        days: number;
        hours: number;
        minutes: number;
        seconds: number;
        millis: number;
    };
    remaining: number;
    text: string;
};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptCountdownProps, {
    remaining: import("vue").ComputedRef<number>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (remaining: number) => any;
    finish: () => any;
}, string, import("vue").PublicProps, Readonly<ChptCountdownProps> & Readonly<{
    onChange?: ((remaining: number) => any) | undefined;
    onFinish?: (() => any) | undefined;
}>, {
    title: string;
    size: "sm" | "md" | "lg";
    interval: number;
    format: string;
    warningThreshold: number;
    finishedText: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
