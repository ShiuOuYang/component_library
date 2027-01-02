import type { DividerDirection } from '../shared/types/ui.types';
/**
 * ChptDivider（CHPT 主題） - 分隔線元件
 *
 * 特性：
 * - 支援水平 / 垂直方向
 * - 中間可放置文字或自訂插槽
 * - 完整 Props 型別定義
 */
interface ChptDividerProps {
    /** 方向 */
    direction?: DividerDirection;
    /** 中間文字 */
    text?: string;
    /** 線條顏色：主題色名（例如 stroke-light、stroke-default、accent），會組成 border-{color} */
    color?: string;
}
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptDividerProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptDividerProps> & Readonly<{}>, {
    text: string;
    color: string;
    direction: DividerDirection;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
