import { type PrintOptions } from '../shared/usePrint';
interface ChptPrintAreaProps {
    /** 列印期間的文件標題（另存 PDF 的預設檔名） */
    title?: string;
    /** 紙張：'A4'、'letter'、'80mm 200mm'… */
    size?: string;
    orientation?: 'portrait' | 'landscape';
    /** 頁面邊界，CSS 寫法 */
    margin?: string;
    /** 頁尾右下角印頁碼 */
    pageNumbers?: boolean;
    /** 印出背景色 */
    printBackground?: boolean;
    /** 列印期間切回淺色 */
    lightTheme?: boolean;
    /** 頁首頁尾也顯示在畫面上（預覽用） */
    showOnScreen?: boolean;
    /** 列印前呼叫（可以 async）；回傳 false 取消 */
    beforePrint?: () => void | boolean | Promise<void | boolean>;
}
/** 只印這個區塊；overrides 可以臨時覆蓋 props 的選項 */
declare function print(overrides?: PrintOptions): Promise<boolean>;
declare var __VLS_1: {
    printedAt: Date;
}, __VLS_3: {
    printing: boolean;
}, __VLS_5: {
    printedAt: Date;
};
type __VLS_Slots = {} & {
    header?: (props: typeof __VLS_1) => any;
} & {
    default?: (props: typeof __VLS_3) => any;
} & {
    footer?: (props: typeof __VLS_5) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptPrintAreaProps, {
    print: typeof print;
    printing: Readonly<import("vue").Ref<boolean, boolean>>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    print: () => any;
    "after-print": () => any;
}, string, import("vue").PublicProps, Readonly<ChptPrintAreaProps> & Readonly<{
    onPrint?: (() => any) | undefined;
    "onAfter-print"?: (() => any) | undefined;
}>, {
    title: string;
    margin: string;
    size: string;
    orientation: "portrait" | "landscape";
    pageNumbers: boolean;
    printBackground: boolean;
    lightTheme: boolean;
    showOnScreen: boolean;
    beforePrint: () => void | boolean | Promise<void | boolean>;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
