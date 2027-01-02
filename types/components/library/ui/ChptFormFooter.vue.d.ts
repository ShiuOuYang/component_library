type __VLS_Props = {
    /** 有未儲存的變更（顯示提示、「捨棄變更」） */
    dirty?: boolean;
    /** 儲存中 */
    saving?: boolean;
    /** 不能儲存（例如沒有變更）；按鈕仍可聚焦，按了不會送出 */
    saveDisabled?: boolean;
    /** 顯示「取消」 */
    cancelable?: boolean;
    /** 有變更時顯示「捨棄變更」 */
    discardable?: boolean;
    /** 捨棄前先確認 */
    confirmDiscard?: boolean;
    /** 要送出的表單 id（操作列不在 <form> 裡時，例如放在 ChptAppShell 底部） */
    form?: string;
    /** 儲存的快捷鍵（'mod+s' = Mac ⌘S、其他 Ctrl+S）；空字串關閉 */
    hotkey?: string;
    /** 黏在畫面（捲動容器）底部 */
    sticky?: boolean;
    saveText?: string;
    savingText?: string;
    cancelText?: string;
    discardText?: string;
};
declare var __VLS_1: {
    dirty: boolean;
    saving: boolean;
}, __VLS_3: {
    saving: boolean;
    dirty: boolean;
};
type __VLS_Slots = {} & {
    status?: (props: typeof __VLS_1) => any;
} & {
    default?: (props: typeof __VLS_3) => any;
};
declare const __VLS_base: import("vue").DefineComponent<__VLS_Props, {
    /** 觸發儲存（同按下按鈕） */
    save: () => void | undefined;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    cancel: () => any;
    save: () => any;
    discard: () => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onCancel?: (() => any) | undefined;
    onSave?: (() => any) | undefined;
    onDiscard?: (() => any) | undefined;
}>, {
    form: string;
    cancelable: boolean;
    cancelText: string;
    sticky: boolean;
    hotkey: string;
    saving: boolean;
    dirty: boolean;
    saveDisabled: boolean;
    discardable: boolean;
    confirmDiscard: boolean;
    saveText: string;
    savingText: string;
    discardText: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
