/** tooltip 主題 */
type DataTooltipTheme = 'dark' | 'light' | 'info' | 'warning' | 'error';
/** tooltip 相對游標的擺放方向 */
type DataTooltipPlacement = 'top' | 'bottom' | 'left' | 'right' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
/** 最大寬度級別 */
type DataTooltipMaxWidth = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'none';
/** 定位策略：absolute 跟著文件流、fixed 跟著視窗 */
type DataTooltipStrategy = 'absolute' | 'fixed';
/** 游標座標 */
interface TooltipPosition {
    x: number;
    y: number;
}
/** tooltip 內的一列資料 */
interface TooltipItem {
    /** 欄位名稱 */
    label?: string;
    /** 已格式化好的值（元件不負責格式化） */
    value?: string | number;
    /** 色塊顏色 */
    color?: string;
    /** 覆寫這一列標籤的 class */
    labelClass?: string;
    /** 覆寫這一列數值的 class */
    valueClass?: string;
}
/** tooltip 要顯示的結構化內容 */
interface TooltipData {
    title?: string;
    /** 已格式化的項目陣列 */
    items?: TooltipItem[];
    /** 補充說明 */
    extra?: string;
}
interface ChptDataTooltipProps {
    /** 是否顯示（由外部控制） */
    visible?: boolean;
    /** 游標座標 */
    position?: TooltipPosition;
    /** 要顯示的結構化內容 */
    data?: TooltipData;
    /** 配色主題 */
    theme?: DataTooltipTheme;
    /** 相對游標的擺放方向 */
    placement?: DataTooltipPlacement;
    /** 是否顯示指向箭頭 */
    showArrow?: boolean;
    /** 相對游標的偏移量 */
    offset?: TooltipPosition;
    /** 最大寬度級別 */
    maxWidth?: DataTooltipMaxWidth;
    /** 是否可用滑鼠移入（例如內含可點的連結） */
    interactive?: boolean;
    /** 定位策略 */
    strategy?: DataTooltipStrategy;
    /** 超出視窗邊界時自動修正位置 */
    autoAdjustPosition?: boolean;
    /** 點擊後固定顯示，不因 mouseleave 關閉 */
    persistent?: boolean;
    /** persistent 模式下是否允許點擊關閉 */
    clickToClose?: boolean;
}
declare var __VLS_13: {
    data: TooltipData;
};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_13) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptDataTooltipProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    close: () => any;
}, string, import("vue").PublicProps, Readonly<ChptDataTooltipProps> & Readonly<{
    onClose?: (() => any) | undefined;
}>, {
    data: TooltipData;
    position: TooltipPosition;
    offset: TooltipPosition;
    visible: boolean;
    placement: DataTooltipPlacement;
    maxWidth: DataTooltipMaxWidth;
    interactive: boolean;
    theme: DataTooltipTheme;
    showArrow: boolean;
    strategy: DataTooltipStrategy;
    autoAdjustPosition: boolean;
    persistent: boolean;
    clickToClose: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
