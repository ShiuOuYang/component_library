/**
 * ChptAffix（CHPT 主題） - 捲動時固定
 *
 * 工具列、表格的篩選列、頁內目錄：捲下去時貼在容器頂端。
 *
 * 用 CSS position: sticky 實作 —— 不是監聽捲動再改成 fixed：
 *   - 不脫離版面，下面的內容不會跳
 *   - 自動跟著最近的捲動容器（後台常見的 overflow-y: auto 內容區也能用）
 * 另外用 IntersectionObserver 看一個哨兵元素，判斷「現在是否貼住」，
 * 讓呼叫端在貼住時加陰影、縮小高度（slot 的 affixed / affixedClass / change 事件）。
 *
 * ⚠️ sticky 只在父元素內有效：父元素比內容矮時不會貼。通常把 ChptAffix 放在長內容的同一層。
 */
interface ChptAffixProps {
    /** 距離捲動容器頂端（px） */
    offsetTop?: number;
    /** 貼住時額外加上的 class（例如 'shadow-md'） */
    affixedClass?: string;
    zIndex?: string;
}
declare var __VLS_1: {
    affixed: boolean;
};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptAffixProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (affixed: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptAffixProps> & Readonly<{
    onChange?: ((affixed: boolean) => any) | undefined;
}>, {
    zIndex: string;
    offsetTop: number;
    affixedClass: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
