interface ChptNetworkStatusProps {
    /** 健康檢查網址（同源、輕量；例如 /api/health） */
    pingUrl?: string;
    /** 健康檢查間隔（毫秒；0 只在事件與手動檢查時打） */
    interval?: number;
    /** 單次健康檢查逾時（毫秒） */
    timeout?: number;
    /** 橫幅位置 */
    placement?: 'top' | 'bottom';
    /** fixed：貼齊視窗；static：照文件流排（放在版面裡自己定位） */
    strategy?: 'fixed' | 'static';
    /** 恢復連線訊息顯示多久（毫秒；0 不顯示） */
    restoredDuration?: number;
    /** 顯示「重新檢查」按鈕 */
    retry?: boolean;
    /** 斷線文字（預設取語系） */
    offlineText?: string;
    /** 恢復文字（預設取語系） */
    restoredText?: string;
}
declare function recheck(): Promise<void>;
declare var __VLS_13: {
    checking: boolean;
    retry: typeof recheck;
};
type __VLS_Slots = {} & {
    offline?: (props: typeof __VLS_13) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptNetworkStatusProps, {
    online: Readonly<import("vue").Ref<boolean, boolean>>;
    checking: Readonly<import("vue").Ref<boolean, boolean>>;
    check: () => Promise<boolean>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (online: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptNetworkStatusProps> & Readonly<{
    onChange?: ((online: boolean) => any) | undefined;
}>, {
    interval: number;
    placement: "top" | "bottom";
    pingUrl: string;
    timeout: number;
    strategy: "fixed" | "static";
    restoredDuration: number;
    retry: boolean;
    offlineText: string;
    restoredText: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
