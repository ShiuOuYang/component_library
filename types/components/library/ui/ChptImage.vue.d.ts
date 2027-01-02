import { type ViewerImage } from './ChptImageViewer.vue';
/**
 * ChptImage（CHPT 主題） - 圖片
 *
 * 一般的 <img> 加上三件常被漏掉的事：
 *   - 載入中顯示骨架、載入失敗顯示圖示與替代文字（而不是瀏覽器的破圖）
 *   - 固定外框大小 + object-fit，版面不會因為圖片晚到而跳動
 *   - preview：點了用 ChptImageViewer 全螢幕看，可放大、旋轉、切換同一組的其他圖
 *
 * alt 是必填：描述圖片內容（「SMT-02 第 3 片 PCB 的焊點橋接」）；
 * 純裝飾的圖請傳 alt=""，螢幕閱讀器會略過。
 */
interface ChptImageProps {
    src: string;
    alt: string;
    /** 外框寬高（數字 = px，或任何 CSS 長度） */
    width?: number | string;
    height?: number | string;
    fit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
    lazy?: boolean;
    rounded?: 'none' | 'sm' | 'md' | 'lg' | 'full';
    /** 點擊放大預覽 */
    preview?: boolean;
    /** 預覽時可以左右切換的整組圖（不給時只有自己） */
    previewSrcList?: (string | ViewerImage)[];
}
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    error?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptImageProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    error: () => any;
    load: () => any;
    preview: (index: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptImageProps> & Readonly<{
    onError?: (() => any) | undefined;
    onLoad?: (() => any) | undefined;
    onPreview?: ((index: number) => any) | undefined;
}>, {
    width: number | string;
    height: number | string;
    rounded: "none" | "sm" | "md" | "lg" | "full";
    lazy: boolean;
    fit: "cover" | "contain" | "fill" | "none" | "scale-down";
    preview: boolean;
    previewSrcList: (string | ViewerImage)[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
