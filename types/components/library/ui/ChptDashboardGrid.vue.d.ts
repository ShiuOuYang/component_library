import { type GridCompact, type GridItem } from '../shared/gridLayout';
/**
 * ChptDashboardGrid（CHPT 主題） - 可拖曳排列的儀表板格線
 *
 * 戰情室、產線看板這類「每個人想看的東西不一樣」的頁面：使用者可以自己拖動區塊、調整大小，
 * 版面可以記在 localStorage（persistKey）或由你存到後端（v-model）。
 *
 * - 拖標題列左側的把手移動、拖右下角調整大小（滑鼠、手指都可以）；別的區塊會被推開，放開後全部往上靠攏；拖到畫面上下緣會自己捲
 * - 鍵盤：Tab 到把手，方向鍵移動一格、Shift + 方向鍵調整大小，結果以 aria-live 念出；Escape 取消拖曳
 * - 寬度小於 stackBelow（預設 640px）時改成一欄由上到下排列（手機），這時不能編輯
 * - static 的區塊固定不動
 * - 拖到一半版面更新了（標題換了、多一塊）：照新的版面放下去；拖的那一塊被拿掉、固定住了就取消
 */
export interface DashboardItem extends GridItem {
    title?: string;
}
interface ChptDashboardGridProps {
    /** 版面（v-model）：每個區塊的 id、位置 x / y、大小 w / h（以格為單位） */
    modelValue: DashboardItem[];
    /** 欄數 */
    cols?: number;
    /** 一列的高度（px） */
    rowHeight?: number;
    /** 區塊間距（px） */
    gap?: number;
    /** 可以拖曳、調整大小 */
    editable?: boolean;
    /** 往上靠攏（vertical）或保留空位（none） */
    compact?: GridCompact;
    /** 容器寬度小於這個值時改成一欄（px）；0 為不切換 */
    stackBelow?: number;
    /** 把版面記在 localStorage（鍵 chpt-dashboard:{persistKey}） */
    persistKey?: string;
    ariaLabel?: string;
}
declare var __VLS_7: {
    item: DashboardItem;
}, __VLS_10: string, __VLS_11: {
    item: DashboardItem;
}, __VLS_13: {
    item: DashboardItem;
};
type __VLS_Slots = {} & {
    [K in NonNullable<typeof __VLS_10>]?: (props: typeof __VLS_11) => any;
} & {
    actions?: (props: typeof __VLS_7) => any;
} & {
    default?: (props: typeof __VLS_13) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptDashboardGridProps, {
    /** 目前（整理過的）版面 */
    layout: () => DashboardItem[];
    /** 清掉 persistKey 記住的版面（不改目前的版面） */
    clearSaved: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (layout: DashboardItem[]) => any;
    "layout-change": (layout: DashboardItem[]) => any;
}, string, import("vue").PublicProps, Readonly<ChptDashboardGridProps> & Readonly<{
    "onUpdate:modelValue"?: ((layout: DashboardItem[]) => any) | undefined;
    "onLayout-change"?: ((layout: DashboardItem[]) => any) | undefined;
}>, {
    cols: number;
    gap: number;
    ariaLabel: string;
    rowHeight: number;
    editable: boolean;
    compact: GridCompact;
    persistKey: string;
    stackBelow: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
