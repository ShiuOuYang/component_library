export interface ShortcutHelpItem {
    hotkeys: string[];
    description: string;
    group?: string;
}
type __VLS_Props = {
    /** 是否開啟（v-model）；不綁也可以，按 hotkey 自己開關 */
    modelValue?: boolean;
    /** 開關說明的快捷鍵；空字串關閉 */
    hotkey?: string;
    title?: string;
    /** 補充的說明項目（不是 useHotkey 註冊的按鍵） */
    extra?: ShortcutHelpItem[];
    /** 也列出停用中的快捷鍵 */
    showDisabled?: boolean;
    /** 分組順序；沒列到的依出現順序排在後面 */
    groupOrder?: string[];
    /** 超過幾筆時顯示搜尋框 */
    searchThreshold?: number;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (value: boolean) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((value: boolean) => any) | undefined;
}>, {
    title: string;
    extra: ShortcutHelpItem[];
    modelValue: boolean;
    hotkey: string;
    showDisabled: boolean;
    groupOrder: string[];
    searchThreshold: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
