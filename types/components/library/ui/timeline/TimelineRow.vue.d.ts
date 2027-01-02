import { type RowSlots } from '../../shared/useRowSlots';
import type { TimelineItem } from '../ChptTimeline.vue';
type __VLS_Props = {
    item: TimelineItem;
    /** 第幾筆 */
    index: number;
    /** 最後一筆：下面沒有線 */
    last: boolean;
    /** 下一筆還在進行中：線畫虛線 */
    dashed: boolean;
    /** 外面給的插槽 */
    from: RowSlots;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
