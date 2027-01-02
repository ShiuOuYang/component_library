import { type ComponentPublicInstance } from 'vue';
/**
 * ChptErrorBoundary（CHPT 主題） - 錯誤邊界
 *
 * 子元件在 setup、render、生命週期、watcher 或事件處理丟出錯誤時，只有這個區塊換成錯誤畫面，
 * 頁面其他部分照常運作（不然一個圖表壞掉，整頁可能變成白屏或卡在半渲染的狀態）。
 *
 * - 預設畫面：「這個區塊發生錯誤」＋重試；重試時子元件整個重新建立
 * - resetKeys 改變時自動重置（例如換了查詢條件、換頁）
 * - #fallback 自訂畫面，拿到 error / info / reset
 * - 預設不再往上傳（避免外層的邊界或 app.config.errorHandler 重複處理）；要送到錯誤追蹤服務時用 error 事件，
 *   或設 propagate 讓它繼續往上
 * - 錯誤畫面是 role="alert"（ChptResult），出現時報讀
 */
interface ChptErrorBoundaryProps {
    /** 這些值改變時自動清除錯誤、重新建立子元件 */
    resetKeys?: readonly unknown[];
    /** 錯誤畫面的標題（預設「這個區塊發生錯誤」） */
    title?: string;
    /** 錯誤畫面的說明 */
    description?: string;
    /** 顯示可展開的錯誤訊息（開發 / 內部系統用；對外系統通常關掉） */
    showDetails?: boolean;
    /** 錯誤繼續往上傳（外層邊界、app.config.errorHandler） */
    propagate?: boolean;
}
type __VLS_Slots = {
    default?: () => unknown;
    fallback?: (props: {
        error: unknown;
        info: string;
        reset: () => void;
    }) => unknown;
};
declare function reset(): void;
declare const __VLS_base: import("vue").DefineComponent<ChptErrorBoundaryProps, {
    reset: typeof reset;
    error: import("vue").ShallowRef<unknown, unknown>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    error: (error: unknown, info: string, instance: ComponentPublicInstance | null) => any;
    reset: () => any;
}, string, import("vue").PublicProps, Readonly<ChptErrorBoundaryProps> & Readonly<{
    onError?: ((error: unknown, info: string, instance: ComponentPublicInstance | null) => any) | undefined;
    onReset?: (() => any) | undefined;
}>, {
    title: string;
    description: string;
    resetKeys: readonly unknown[];
    showDetails: boolean;
    propagate: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
