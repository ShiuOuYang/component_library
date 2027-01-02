/**
 * ChptResult（CHPT 主題） - 結果頁
 *
 * 用途：一個流程或一整頁的「結果」—— 送出成功、匯入失敗、沒有權限、找不到頁面。
 * 與其他反饋元件的分工：
 *   - ChptToast：短暫提示，不打斷操作
 *   - ChptAlert：頁面中的一條訊息
 *   - ChptEmpty：「還沒有資料」
 *   - ChptResult：整塊區域就是這個結果，通常附上下一步的按鈕（#extra）
 *
 * 失敗類（error / warning / 403 / 404 / 500）用 role="alert"，會被螢幕閱讀器立即唸出；
 * 其他用 role="status"。
 */
type ResultStatus = 'success' | 'error' | 'warning' | 'info' | '403' | '404' | '500';
interface ChptResultProps {
    /** 狀態：決定圖示、顏色與預設標題 */
    status?: ResultStatus;
    /** 標題；不給時用狀態的預設標題 */
    title?: string;
    /** 副標題（說明發生了什麼、接下來可以怎麼做） */
    subTitle?: string;
    /** 精簡版（放在卡片或對話框裡） */
    compact?: boolean;
}
declare var __VLS_1: {}, __VLS_9: {}, __VLS_11: {}, __VLS_13: {}, __VLS_15: {};
type __VLS_Slots = {} & {
    icon?: (props: typeof __VLS_1) => any;
} & {
    title?: (props: typeof __VLS_9) => any;
} & {
    subTitle?: (props: typeof __VLS_11) => any;
} & {
    extra?: (props: typeof __VLS_13) => any;
} & {
    default?: (props: typeof __VLS_15) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptResultProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptResultProps> & Readonly<{}>, {
    title: string;
    status: ResultStatus;
    compact: boolean;
    subTitle: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
