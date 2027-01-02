/**
 * 左右捲動時固定在左邊的座標軸與名稱（圖表內部使用，沒有匯出）
 *
 * 圖比框寬、要左右捲的時候，刻度與名稱會跟著捲出去，看得到線卻不知道是多少、是誰。
 * 這裡把 svg 的 from～to 這一段再畫一次，捲到它要離開時停在左邊，蓋住捲過去的內容。
 *
 * - 放在捲動框裡、svg 的後面，捲動了才放（v-if="view[0] > 1"，view 從 useChartScroll 來）；捲動框要有 v-scroll-region，底色才會一樣
 * - 座標跟原圖一樣；刻度給 ticks，其他東西畫在 slot
 * - 圖表外框匯出時會把圖攤開來畫，不需要它
 *
 * 🔧 不用 <use href="#…"> 引用原圖：同一頁有兩個 Vue app 時 useId() 會重複，捲動後會顯示成另一張圖的刻度
 */
interface ChartAxisPinProps {
    /** 刻度的數值，靠右對齊 */
    ticks?: readonly {
        y: number;
        text: string;
    }[];
    /** 固定哪一段（svg 座標）：從 from 到 to。左邊有可以捲走的東西時 from 大於 0 */
    from?: number;
    to: number;
    /** 整張圖的寬度 */
    contentWidth: number;
    height: number;
}
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChartAxisPinProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChartAxisPinProps> & Readonly<{}>, {
    from: number;
    ticks: readonly {
        y: number;
        text: string;
    }[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
