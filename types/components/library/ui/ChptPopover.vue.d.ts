/**
 * ChptPopover（CHPT 主題） - 氣泡卡片
 *
 * 點（或滑過）觸發元素時，在旁邊彈出一張可放任意內容的卡片：
 * 說明文字、小表單、操作按鈕、使用者資訊卡……
 *
 * 與相近元件的分工：
 *   - ChptTooltip：只有一行文字、純提示、不能互動
 *   - ChptPopconfirm：固定的「確定 / 取消」確認
 *   - ChptDropdown：一組動作選單
 *   - ChptPopover：以上都不是的時候
 *
 * 無障礙（非模態 dialog，照 WAI-ARIA disclosure 的精神）：
 *   - 觸發元素自動帶 aria-haspopup="dialog" / aria-expanded / aria-controls
 *   - 卡片緊接在觸發元素後面（不 Teleport），Tab 從觸發鈕往下就會進到卡片裡的按鈕
 *   - Escape 關閉並把焦點還給觸發元素；焦點離開整個元件、或點外面也會關閉
 *   - hover 觸發同時支援鍵盤聚焦開啟 —— 只能滑鼠打開的內容，鍵盤使用者永遠看不到
 */
type PopoverPlacement = 'top' | 'top-start' | 'top-end' | 'bottom' | 'bottom-start' | 'bottom-end' | 'left' | 'right';
interface ChptPopoverProps {
    /** 是否開啟（v-model:open；不綁時由元件自己管理） */
    open?: boolean;
    /** 觸發方式：click 點擊 / hover 滑過（也含鍵盤聚焦）/ focus 聚焦 / manual 只由 v-model 控制 */
    trigger?: 'click' | 'hover' | 'focus' | 'manual';
    /** 位置；放不下時換到對面、往畫面裡移 */
    placement?: PopoverPlacement;
    /** 標題（也可用 #title 插槽）；有標題時卡片以它命名 */
    title?: string;
    /** 內容文字（複雜內容用 #content 插槽） */
    content?: string;
    /**
     * 卡片寬度（CSS 值，例如 '18rem'）。
     * 不設定時依內容寬度、最寬 20rem —— 卡片是 absolute，不給寬度的話會被擠成觸發鈕那麼窄
     */
    width?: string;
    /** 沒有標題時卡片的無障礙名稱 */
    ariaLabel?: string;
    /** 卡片內距（放自訂清單等需要貼齊邊緣的內容時關掉） */
    padded?: boolean;
    /** hover 觸發的開啟 / 關閉延遲（ms） */
    openDelay?: number;
    closeDelay?: number;
    /** 禁用 */
    disabled?: boolean;
}
declare function show(): void;
/** 卡片裡的按鈕關閉卡片時，焦點原本在卡片裡 —— 要還給觸發元素，不能掉回 <body> */
declare function closeFromContent(): void;
declare function toggle(): void;
declare var __VLS_1: {
    open: boolean;
    toggle: typeof toggle;
    attrs: {
        'aria-haspopup': "dialog";
        'aria-expanded': boolean;
        'aria-controls': string | undefined;
    };
}, __VLS_9: {}, __VLS_11: {
    close: typeof closeFromContent;
};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
} & {
    title?: (props: typeof __VLS_9) => any;
} & {
    content?: (props: typeof __VLS_11) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptPopoverProps, {
    open: typeof show;
    close: () => void;
    toggle: typeof toggle;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:open": (value: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptPopoverProps> & Readonly<{
    "onUpdate:open"?: ((value: boolean) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    open: boolean;
    width: string;
    trigger: "click" | "hover" | "focus" | "manual";
    ariaLabel: string;
    placement: PopoverPlacement;
    content: string;
    padded: boolean;
    openDelay: number;
    closeDelay: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
