import { type ChptLocaleInput, type ConfigSize } from '../shared/config';
/**
 * ChptConfigProvider —— 一個區塊內的元件統一尺寸與內建文字
 *
 * ```vue
 * <ChptConfigProvider size="sm" :locale="enUS">
 *   <ChptTable … />   ← 「No data」「Loading」
 *   <ChptInput … />   ← 預設 sm
 * </ChptConfigProvider>
 * ```
 */
interface ChptConfigProviderProps {
    /** 表單元件與按鈕的預設尺寸（元件自己有傳 size 時以元件為準） */
    size?: ConfigSize;
    /** 內建文字；可以只給部分欄位 */
    locale?: ChptLocaleInput;
    /** 很長的清單、選單、樹每一列都畫出來（平常超過 100 列時只畫看得到的附近）：自動化測試要找畫面外的某一列時用 */
    renderAll?: boolean;
}
declare var __VLS_1: {};
type __VLS_Slots = {} & {
    default?: (props: typeof __VLS_1) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptConfigProviderProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptConfigProviderProps> & Readonly<{}>, {
    size: ConfigSize;
    locale: ChptLocaleInput;
    renderAll: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
