/**
 * ChptTour —— 新功能導覽（一步一步指出畫面上的元素）
 *
 * WAI-ARIA 對話框：開啟時焦點移到面板裡的主要按鈕、Tab 只在面板內循環、
 * Esc 關閉、← → 切換步驟，關閉後焦點回到開啟前的位置。
 * 目標找不到（還沒渲染、被 v-if 掉）時該步驟改成置中顯示，不會卡住整個導覽。
 */
export interface TourStep {
    /** 要指出的元素：CSS 選擇器、元素本身，或回傳元素的函式；不給則置中 */
    target?: string | HTMLElement | (() => HTMLElement | null | undefined);
    title: string;
    description?: string;
    placement?: 'top' | 'bottom' | 'left' | 'right' | 'center';
}
interface ChptTourProps {
    open?: boolean;
    current?: number;
    steps: TourStep[];
    /** 顯示遮罩並挖出目標 */
    mask?: boolean;
    /** 點遮罩關閉 */
    closeOnMaskClick?: boolean;
    finishText?: string;
    /** 目標四周留白（px） */
    gap?: number;
}
declare function measure(): void;
declare function go(index: number): void;
declare var __VLS_7: {
    step: TourStep;
    index: number;
};
type __VLS_Slots = {} & {
    content?: (props: typeof __VLS_7) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptTourProps, {
    go: typeof go;
    refresh: typeof measure;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    change: (index: number) => any;
    close: (reason: "skip" | "finish") => any;
    "update:open": (open: boolean) => any;
    finish: () => any;
    "update:current": (index: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptTourProps> & Readonly<{
    onChange?: ((index: number) => any) | undefined;
    onClose?: ((reason: "skip" | "finish") => any) | undefined;
    "onUpdate:open"?: ((open: boolean) => any) | undefined;
    onFinish?: (() => any) | undefined;
    "onUpdate:current"?: ((index: number) => any) | undefined;
}>, {
    mask: boolean;
    current: number;
    open: boolean;
    gap: number;
    closeOnMaskClick: boolean;
    finishText: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
