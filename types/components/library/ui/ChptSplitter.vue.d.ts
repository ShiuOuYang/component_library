/**
 * ChptSplitter（CHPT 主題） - 可拖曳調整的分割面板
 *
 * 左右（或上下）兩個區塊，中間的分隔線可以拖、也可以用鍵盤調：
 * 左邊清單 / 右邊明細、上面圖表 / 下面資料表。
 * v-model 是第一個面板佔的百分比。
 *
 * 照 WAI-ARIA window splitter：
 *   - 分隔線是可聚焦的 role="separator"，aria-valuenow = 百分比、aria-controls 指向第一個面板
 *   - ← → （上下排列時 ↑ ↓）每次調整 step，Shift 加大到 10 倍；Home / End 到最小 / 最大
 *   - Enter 或雙擊：收合第一個面板 / 還原到收合前的大小
 *   - 名稱請用 ariaLabel 說明它分開的是什麼（「清單與明細」）
 */
interface ChptSplitterProps {
    /** v-model：第一個面板的百分比 */
    modelValue?: number;
    direction?: 'horizontal' | 'vertical';
    min?: number;
    max?: number;
    /** 鍵盤每次調整的百分比 */
    step?: number;
    disabled?: boolean;
    ariaLabel?: string;
}
declare var __VLS_1: {}, __VLS_3: {};
type __VLS_Slots = {} & {
    start?: (props: typeof __VLS_1) => any;
} & {
    end?: (props: typeof __VLS_3) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptSplitterProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (value: number) => any;
    "resize-end": (value: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptSplitterProps> & Readonly<{
    "onUpdate:modelValue"?: ((value: number) => any) | undefined;
    "onResize-end"?: ((value: number) => any) | undefined;
}>, {
    disabled: boolean;
    min: number;
    max: number;
    step: number;
    modelValue: number;
    ariaLabel: string;
    direction: "horizontal" | "vertical";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
