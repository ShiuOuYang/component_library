export interface FloatButtonItem {
    /** 識別值 */
    key: string | number;
    /** 名稱（顯示文字與輔助科技名稱） */
    label: string;
    /** 圖示（Material Symbols 名稱）；沒給時顯示名稱第一個字 */
    icon?: string;
    /** 停用 */
    disabled?: boolean;
}
type Placement = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
type Direction = 'up' | 'down' | 'left' | 'right';
type __VLS_Props = {
    /** 快捷動作；空陣列時主按鈕就是一般按鈕 */
    items?: FloatButtonItem[];
    /** 主按鈕名稱；預設語系「快捷動作」 */
    label?: string;
    /** 主按鈕圖示；預設 add（展開時轉 45° 變成 ✕） */
    icon?: string;
    /** 位置 */
    placement?: Placement;
    /** 與邊緣的距離（px） */
    offsetX?: number;
    offsetY?: number;
    /** 展開方向；預設依位置（下方往上、上方往下） */
    direction?: Direction;
    /** 項目旁顯示文字標籤；false 時只顯示圖示（名稱改放 aria-label / title） */
    showLabels?: boolean;
    /** fixed：固定在視窗；absolute：放在定位容器內 */
    strategy?: 'fixed' | 'absolute';
    /** 主按鈕尺寸 */
    size?: 'md' | 'lg';
    /** 主按鈕配色 */
    variant?: 'primary' | 'neutral';
    /** 展開狀態（v-model:open） */
    open?: boolean;
};
declare var __VLS_1: {
    open: boolean;
};
type __VLS_Slots = {} & {
    icon?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<__VLS_Props, {
    /** 展開並聚焦第一項 */
    open: () => Promise<void>;
    /** 收合 */
    close: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {
    click: (event: MouseEvent) => any;
    select: (item: FloatButtonItem) => any;
    "update:open": (open: boolean) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onClick?: ((event: MouseEvent) => any) | undefined;
    onSelect?: ((item: FloatButtonItem) => any) | undefined;
    "onUpdate:open"?: ((open: boolean) => any) | undefined;
}>, {
    label: string;
    items: FloatButtonItem[];
    open: boolean;
    size: "md" | "lg";
    icon: string;
    direction: Direction;
    variant: "primary" | "neutral";
    placement: Placement;
    offsetX: number;
    offsetY: number;
    strategy: "fixed" | "absolute";
    showLabels: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
