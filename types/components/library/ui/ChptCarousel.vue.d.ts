/**
 * ChptCarousel（CHPT 主題） - 輪播
 *
 * 看板首頁的公告、產線即時畫面輪播、產品圖。內容用預設插槽畫：
 * ```vue
 * <ChptCarousel :items="banners" aria-label="公告" autoplay>
 *   <template #default="{ item }"><img :src="item.src" :alt="item.alt" /></template>
 * </ChptCarousel>
 * ```
 *
 * 照 WAI-ARIA carousel：
 *   - 自動播放時第一個可聚焦元素是暫停鈕；滑鼠停留、手指按著、或用鍵盤移到裡面時自動暫停
 *   - 自動輪播時 aria-live="off"（不要每幾秒打斷報讀一次），手動切換時 polite
 *   - 每一張是 role="group" aria-roledescription="slide"，看不到的那幾張 inert（不會被 Tab 到）
 *   - 指示點是一般按鈕，目前那張 aria-current；焦點在輪播裡時 ← → 也能切換
 * 使用者設定「減少動態效果」時不做滑動動畫、也不自動播放。
 */
interface ChptCarouselProps {
    items: unknown[];
    /** v-model：目前第幾張 */
    modelValue?: number;
    ariaLabel: string;
    autoplay?: boolean;
    /** 自動播放間隔（ms） */
    interval?: number;
    loop?: boolean;
    arrows?: boolean;
    indicators?: boolean;
    height?: string;
}
declare function goTo(index: number): void;
declare var __VLS_7: {
    item: unknown;
    index: number;
    active: boolean;
};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_7) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptCarouselProps, {
    next: () => void;
    prev: () => void;
    goTo: typeof goTo;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (index: number, previous: number) => any;
    "update:modelValue": (index: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptCarouselProps> & Readonly<{
    onChange?: ((index: number, previous: number) => any) | undefined;
    "onUpdate:modelValue"?: ((index: number) => any) | undefined;
}>, {
    height: string;
    modelValue: number;
    interval: number;
    loop: boolean;
    autoplay: boolean;
    arrows: boolean;
    indicators: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
