/**
 * ChptModal（CHPT 主題） - 通用模態框 / 多視窗
 *
 * 整合 DraggableModal 的豐富功能，提供兩種佈局模式：
 *
 * mode="dialog"：簡潔置中確認框（可調整尺寸、遮罩點擊關閉）
 *  - 適合：表單、確認、訊息對話框
 *
 * mode="window"：完整多視窗工作面板
 *  - 支援拖曳移動、拖曳縮放、最大化/還原、最小化到口袋（ModalDock）
 *  - 多個 window 同時開啟時自動管理 z-index
 *
 * 外部控制：透過 template ref 呼叫 open/close/minimize/maximize/restore，
 * 或使用 useModalManager() 的 restoreAll()/closeAll()。
 * 需搭配 <ModalDock /> 顯示被最小化的 window。
 */
type ModalSize = 'sm' | 'md' | 'lg' | 'xl';
type ChptModalMode = 'dialog' | 'window';
interface ChptModalProps {
    /** v-model 值 */
    modelValue?: boolean;
    /** 佈局模式：dialog 對話框 / window 多視窗 */
    mode?: ChptModalMode;
    /**
     * 無標題時的無障礙名稱。
     * role="dialog" 一定要有可及名稱，否則螢幕閱讀器只會念「對話方塊」。
     */
    ariaLabel?: string;
    /** 標題 */
    title?: string;
    /** 視窗 ID（window 多實例時用） */
    id?: string;
    /** 寬度（px/百分比） */
    width?: string | number;
    /** 高度（px/百分比） */
    height?: string | number;
    /** 預設尺寸（dialog 模式） */
    size?: ModalSize;
    /** 是否全寬 */
    fullWidth?: boolean;
    /** 是否顯示關閉按鈕 */
    closable?: boolean;
    /** 點擊遮罩是否關閉 */
    maskClosable?: boolean;
    /** 遮罩透明度（0~1） */
    backdropOpacity?: number;
    /** 內容區高度上限 */
    bodyHeight?: number | string;
    draggable?: boolean;
    resizable?: boolean;
    minimizable?: boolean;
    maximizable?: boolean;
    x?: number | null;
    y?: number | null;
    minWidth?: number;
    minHeight?: number;
    /**
     * window：最大寬度（px）。預設為視窗寬度減 40。
     * 自 DraggableModal 移植 —— 原本 ChptModal 把這個上限寫死在 constrainToViewport()。
     */
    maxWidth?: number;
    /** window：最大高度（px）。預設為視窗高度減 40 */
    maxHeight?: number;
    defaultMaximized?: boolean;
    headerBgColor?: string;
    headerTextColor?: string;
    borderClass?: string;
    roundedClass?: string;
    shadowClass?: string;
    contentPadding?: string;
    footerBgColor?: string;
}
declare function doMinimize(): void;
declare function handleClose(): void;
declare var __VLS_25: {}, __VLS_27: {}, __VLS_35: {}, __VLS_37: {}, __VLS_39: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_25) => any;
} & {
    footer?: (props: typeof __VLS_27) => any;
} & {
    title?: (props: typeof __VLS_35) => any;
} & {
    default?: (props: typeof __VLS_37) => any;
} & {
    footer?: (props: typeof __VLS_39) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptModalProps, {
    modalId: string;
    open: () => void;
    close: typeof handleClose;
    minimize: typeof doMinimize;
    maximize: () => void;
    restore: () => void;
    setPosition: (x: number, y: number) => void;
    setSize: (width: number, height: number) => void;
    center: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: () => any;
    open: () => any;
    "update:modelValue": (value: boolean) => any;
    restore: () => any;
    minimize: (value: boolean) => any;
    maximize: () => any;
}, string, import("vue").PublicProps, Readonly<ChptModalProps> & Readonly<{
    onClose?: (() => any) | undefined;
    onOpen?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((value: boolean) => any) | undefined;
    onRestore?: (() => any) | undefined;
    onMinimize?: ((value: boolean) => any) | undefined;
    onMaximize?: (() => any) | undefined;
}>, {
    title: string;
    x: number | null;
    y: number | null;
    size: ModalSize;
    fullWidth: boolean;
    width: string | number;
    height: string | number;
    mode: ChptModalMode;
    modelValue: boolean;
    id: string;
    ariaLabel: string;
    maxHeight: number;
    maxWidth: number;
    minWidth: number;
    headerBgColor: string;
    closable: boolean;
    maskClosable: boolean;
    backdropOpacity: number;
    bodyHeight: number | string;
    draggable: boolean;
    resizable: boolean;
    minimizable: boolean;
    maximizable: boolean;
    minHeight: number;
    defaultMaximized: boolean;
    headerTextColor: string;
    borderClass: string;
    roundedClass: string;
    shadowClass: string;
    contentPadding: string;
    footerBgColor: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
