/**
 * ChptMarquee（CHPT 主題） - 公告跑馬燈
 *
 * 產線看板、系統頂端的公告列：內容超出寬度時橫向循環捲動，放得下時就靜靜擺著。
 *
 *   - 滑鼠移入、鍵盤聚焦到連結時暫停；另有暫停鈕（aria-pressed）可以一直停著
 *   - prefers-reduced-motion：不捲動，改成可換行的靜態清單
 *   - 清單是 <ul>，螢幕閱讀器照順序讀；循環用的複本 aria-hidden，不會重複念
 *   - 不是 live region：公告持續在動，不該一直打斷使用者
 *
 * 每則公告可以有 level（info / warning / danger，前面的色點）與 href（連結）。
 */
export type MarqueeLevel = 'info' | 'warning' | 'danger';
export interface MarqueeItem {
    /** 唯一鍵（沒給時用位置） */
    id?: string | number;
    text: string;
    level?: MarqueeLevel;
    href?: string;
}
interface ChptMarqueeProps {
    /** 公告：字串或 { text, level?, href? } */
    items?: (string | MarqueeItem)[];
    /** 捲動速度（px / 秒） */
    speed?: number;
    /** 區塊名稱（預設取語系「公告」） */
    label?: string;
    /** 左側圖示（Material Symbols） */
    icon?: string;
    /** 整條的色調 */
    tone?: 'neutral' | 'info' | 'warning' | 'danger';
}
declare function measure(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptMarqueeProps, {
    measure: typeof measure;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "item-click": (item: string | MarqueeItem, index: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptMarqueeProps> & Readonly<{
    "onItem-click"?: ((item: string | MarqueeItem, index: number) => any) | undefined;
}>, {
    label: string;
    items: (string | MarqueeItem)[];
    icon: string;
    speed: number;
    tone: "neutral" | "info" | "warning" | "danger";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
