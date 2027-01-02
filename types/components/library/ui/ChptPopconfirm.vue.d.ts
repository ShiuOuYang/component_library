/**
 * ChptPopconfirm（CHPT 主題） - 彈出式確認元件
 *
 * 特性：
 * - 點擊觸發顯示確認彈窗
 * - 確認 / 取消按鈕
 * - 完整 Props / Emits 型別定義
 * - 無障礙：role="dialog" 與訊息關聯、開啟時焦點移入、關閉後歸還觸發元素、
 *   Escape 與點擊外部關閉（原本這些都沒有，彈窗開了之後鍵盤完全無法操作）
 */
interface ChptPopconfirmProps {
    /** 確認訊息 */
    message?: string;
    /** 確認按鈕文字 */
    confirmText?: string;
    /** 取消按鈕文字 */
    cancelText?: string;
    /** 確認按鈕顏色（ChptButton color） */
    color?: 'primary' | 'secondary' | 'success' | 'danger' | 'warning';
}
declare var __VLS_1: {}, __VLS_9: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
} & {
    message?: (props: typeof __VLS_9) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptPopconfirmProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    cancel: () => any;
    confirm: () => any;
}, string, import("vue").PublicProps, Readonly<ChptPopconfirmProps> & Readonly<{
    onCancel?: (() => any) | undefined;
    onConfirm?: (() => any) | undefined;
}>, {
    color: "primary" | "secondary" | "success" | "danger" | "warning";
    cancelText: string;
    message: string;
    confirmText: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
