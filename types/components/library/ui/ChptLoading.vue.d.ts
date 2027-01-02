/**
 * ChptLoading（CHPT 主題） - 區塊載入遮罩
 *
 * 包住一塊內容（卡片、圖表、表單），載入中時蓋上半透明遮罩與 Spinner，舊內容留在底下不閃白。
 *
 *   - 外層 aria-busy：螢幕閱讀器知道這塊正在更新
 *   - 遮罩出現時內容 inert（blockInteraction，預設開）：滑鼠點不到、Tab 進不去
 *   - delay：載入超過這麼久才顯示遮罩，快速的請求不會閃一下（aria-busy 仍立即設定）
 *
 * 不想多包一層元素時，用 v-loading 指令。
 */
interface ChptLoadingProps {
    /** 是否載入中 */
    loading?: boolean;
    /** 遮罩上的文字（預設只有圖示，名稱取語系的「載入中」） */
    text?: string;
    /** 載入超過幾毫秒才顯示遮罩 */
    delay?: number;
    /** 遮罩出現時讓內容無法操作 */
    blockInteraction?: boolean;
    /** 圖示大小（px） */
    size?: number;
}
declare var __VLS_1: {}, __VLS_9: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
} & {
    indicator?: (props: typeof __VLS_9) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptLoadingProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptLoadingProps> & Readonly<{}>, {
    text: string;
    loading: boolean;
    size: number;
    delay: number;
    blockInteraction: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
