/**
 * ChptDrawer（CHPT 主題） - 抽屜 / 側滑面板
 *
 * 特性：
 * - v-model 控制開關
 * - 四個方向滑出、可設定尺寸
 * - Teleport 掛載到 body
 * - 完整 Props / Emits 型別定義
 * - 無障礙：role="dialog"、焦點陷阱與歸還、背景捲動鎖、Escape 關閉
 *   （原本這三件事一件都沒有，鍵盤使用者打開後 Tab 會直接跑到背後的頁面）
 * - 開啟時聚焦內容裡第一個可操作的元素（標題列的關閉鈕排最後）；內容裡可用 autofocus 指定
 * - size 超過視窗時以視窗為上限（手機上不會被切掉）；偏好減少動態時不做滑動動畫
 */
type DrawerPlacement = 'left' | 'right' | 'top' | 'bottom';
interface ChptDrawerProps {
    /** v-model 值 */
    modelValue?: boolean;
    /** 標題 */
    title?: string;
    /** 滑出方向 */
    placement?: DrawerPlacement;
    /** 尺寸（水平放寬度，垂直放高度，px/百分比） */
    size?: number | string;
    /** 是否顯示關閉按鈕 */
    closable?: boolean;
    /** 點擊遮罩是否關閉 */
    maskClosable?: boolean;
    /** 遮罩透明度 */
    backdropOpacity?: number;
    /** 無標題時的無障礙名稱（role="dialog" 一定要有可及名稱） */
    ariaLabel?: string;
    /** 按 Escape 是否關閉 */
    closeOnEscape?: boolean;
}
declare function handleClose(): void;
declare var __VLS_27: {}, __VLS_29: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_27) => any;
} & {
    footer?: (props: typeof __VLS_29) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptDrawerProps, {
    /** 打開 */
    open: () => void;
    /** 關閉（與按關閉鈕相同，會送出 close） */
    close: typeof handleClose;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: () => any;
    "update:modelValue": (value: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptDrawerProps> & Readonly<{
    onClose?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((value: boolean) => any) | undefined;
}>, {
    title: string;
    size: number | string;
    modelValue: boolean;
    ariaLabel: string;
    placement: DrawerPlacement;
    closable: boolean;
    maskClosable: boolean;
    backdropOpacity: number;
    closeOnEscape: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
