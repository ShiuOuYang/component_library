/**
 * ChptHoldButton（CHPT 主題） - 長按確認按鈕
 *
 * 危險或不可復原的操作（報廢、清除設備計數、解除安全鎖、強制結單）用「按住不放」代替確認對話框：
 * 按住時由左往右填滿，放開就取消；填滿才送出 confirm。手套、觸控螢幕上比對話框好按，也不會被誤觸。
 *
 * - 滑鼠、觸控、筆：按住；手指滑出按鈕或系統取消觸控時取消
 * - 鍵盤：按住空白鍵或 Enter
 * - 螢幕閱讀器（送出的是沒有按壓過程的點擊）：改成兩段式，第一次點擊變成「再按一次確認」，5 秒內再按一次才送出
 * - 按鈕說明（aria-describedby）是「按住 1.5 秒確認」；確認時報讀並震動（支援的裝置）
 * - 確認後要放開才能再按一次，按住不放不會連續觸發
 */
type HoldState = 'idle' | 'holding' | 'done' | 'armed';
interface ChptHoldButtonProps {
    /** 按鈕文字（也可用預設插槽） */
    label?: string;
    /** 要按住多久（ms） */
    duration?: number;
    color?: 'danger' | 'warning' | 'primary' | 'success';
    size?: 'sm' | 'md' | 'lg';
    icon?: string;
    /** 確認後短暫顯示的文字（也可用 #done 插槽）；不給時維持原文字 */
    doneLabel?: string;
    /** 確認後的狀態維持多久（ms），之後恢復 */
    resetAfter?: number;
    block?: boolean;
    disabled?: boolean;
}
type __VLS_Slots = {
    default?: () => unknown;
    done?: () => unknown;
};
declare const __VLS_base: import("vue").DefineComponent<ChptHoldButtonProps, {
    /** 回到初始狀態（不送事件） */
    reset(): void;
    state: import("vue").Ref<HoldState, HoldState>;
    progress: import("vue").Ref<number, number>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    cancel: (progress: number) => any;
    confirm: () => any;
    start: () => any;
}, string, import("vue").PublicProps, Readonly<ChptHoldButtonProps> & Readonly<{
    onCancel?: ((progress: number) => any) | undefined;
    onConfirm?: (() => any) | undefined;
    onStart?: (() => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    size: "sm" | "md" | "lg";
    color: "danger" | "warning" | "primary" | "success";
    icon: string;
    block: boolean;
    duration: number;
    resetAfter: number;
    doneLabel: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
