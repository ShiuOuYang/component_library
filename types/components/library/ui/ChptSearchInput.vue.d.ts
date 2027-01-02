import type { ComponentSize } from '../shared/types/ui.types';
interface ChptSearchInputProps {
    modelValue?: string;
    /** 預留文字；預設「搜尋…」 */
    placeholder?: string;
    /** 無障礙名稱；預設「搜尋」 */
    label?: string;
    size?: ComponentSize;
    disabled?: boolean;
    fullWidth?: boolean;
    /** 打字後多久送出 search（毫秒）；0 表示每次輸入都送 */
    debounce?: number;
    /** 至少幾個字才送出 search（清空時一律送出） */
    minLength?: number;
    /** 搜尋中：放大鏡換成轉圈 */
    loading?: boolean;
    /** 顯示清除鈕 */
    clearable?: boolean;
    /** 聚焦搜尋框的快捷鍵（與 useHotkey 同寫法）；空字串停用 */
    hotkey?: string;
    /** 最近搜尋存在 localStorage 的鍵名；不給就不記錄 */
    recentKey?: string;
    /** 最近搜尋最多幾筆 */
    recentMax?: number;
    /** 搜尋結果筆數；改變時報讀「找到 N 筆」 */
    resultCount?: number | null;
}
declare function addRecent(term: string): void;
declare const __VLS_export: import("vue").DefineComponent<ChptSearchInputProps, {
    input: import("vue").Ref<HTMLInputElement | null, HTMLInputElement | null>;
    focus: () => void | undefined;
    clear: () => void;
    /** 手動加入最近搜尋（例如從別處觸發的搜尋） */
    addRecent: typeof addRecent;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    search: (value: string) => any;
    clear: () => any;
    "update:modelValue": (value: string) => any;
}, string, import("vue").PublicProps, Readonly<ChptSearchInputProps> & Readonly<{
    onSearch?: ((value: string) => any) | undefined;
    onClear?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((value: string) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    loading: boolean;
    size: ComponentSize;
    fullWidth: boolean;
    minLength: number;
    modelValue: string;
    placeholder: string;
    clearable: boolean;
    debounce: number;
    hotkey: string;
    recentKey: string;
    recentMax: number;
    resultCount: number | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
