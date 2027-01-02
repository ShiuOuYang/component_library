/**
 * ChptAlert（CHPT 主題） - 提示條 / 警告元件
 *
 * 特性：
 * - 多種語意色（success / info / warning / danger）
 * - 可選標題、圖示、可關閉
 * - 完整 Props / Emits 型別定義
 */
type AlertType = 'success' | 'info' | 'warning' | 'danger';
interface ChptAlertProps {
    /** 顯示狀態 */
    show?: boolean;
    /** 類型 */
    type?: AlertType;
    /** 標題 */
    title?: string;
    /** 主要訊息 */
    message?: string;
    /** 是否顯示圖示 */
    showIcon?: boolean;
    /** 是否可關閉 */
    closable?: boolean;
    /** 是否全寬 */
    fullWidth?: boolean;
}
declare var __VLS_13: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_13) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptAlertProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: (event: MouseEvent) => any;
}, string, import("vue").PublicProps, Readonly<ChptAlertProps> & Readonly<{
    onClose?: ((event: MouseEvent) => any) | undefined;
}>, {
    title: string;
    type: AlertType;
    fullWidth: boolean;
    message: string;
    show: boolean;
    closable: boolean;
    showIcon: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
