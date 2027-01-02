import { type ReasonCode } from '../shared/reasonCodes';
/**
 * ChptReasonPicker（CHPT 主題） - 原因代碼選擇
 *
 * 停機原因、不良原因、報廢原因、延遲原因：大按鈕點一下就好，代碼統一（之後才能做柏拉圖分析）。
 * - 依 `category` 分頁籤；原因多時顯示搜尋（代碼、名稱、關鍵字，全形半形都可以）
 * - 常用：最近選過的排在最上面（`storage-key` 記在這台電腦，不同用途用不同 key）
 * - `multiple` 可以複選（一件不良品有好幾個原因）
 * - `hotkeys` 數字鍵 1 ~ 9 直接選目前畫面的前 9 個（焦點不在輸入框時）
 * - 色條（`tone`）與圖示幫助辨識，選取狀態也有勾選圖示，不只靠顏色
 */
interface ChptReasonPickerProps {
    /** 原因清單 */
    reasons: ReasonCode[];
    /** 選取的代碼（multiple 時為陣列） */
    modelValue?: string | string[] | null;
    /** 複選 */
    multiple?: boolean;
    /** 顯示搜尋框；'auto' 原因超過 12 個時顯示 */
    search?: boolean | 'auto';
    /** 常用清單記在 localStorage 的 key；false 不記 */
    storageKey?: string | false;
    /** 常用最多幾個；0 不顯示 */
    recentMax?: number;
    /** 顯示代碼 */
    showCode?: boolean;
    /** 「全部」頁籤時，按鈕上顯示分類 */
    showCategory?: boolean;
    /** 數字鍵 1 ~ 9 選取 */
    hotkeys?: boolean;
    /** 按鈕大小 */
    size?: 'md' | 'lg';
    /** 按鈕最小寬度（px），決定一列幾個 */
    tileWidth?: number;
    /** 再點一次已選的（單選）取消選取 */
    deselectable?: boolean;
    /** 區塊名稱（報讀用） */
    label?: string;
    disabled?: boolean;
}
/** 清除搜尋與分類 */
declare function resetFilter(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptReasonPickerProps, {
    resetFilter: typeof resetFilter;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (reason: ReasonCode) => any;
    "update:modelValue": (value: string | string[] | null) => any;
}, string, import("vue").PublicProps, Readonly<ChptReasonPickerProps> & Readonly<{
    onSelect?: ((reason: ReasonCode) => any) | undefined;
    "onUpdate:modelValue"?: ((value: string | string[] | null) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    search: boolean | "auto";
    size: "md" | "lg";
    modelValue: string | string[] | null;
    multiple: boolean;
    recentMax: number;
    hotkeys: boolean;
    storageKey: string | false;
    showCode: boolean;
    showCategory: boolean;
    tileWidth: number;
    deselectable: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
