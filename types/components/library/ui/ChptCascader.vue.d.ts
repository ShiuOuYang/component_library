import type { ComponentSize } from '../shared/types/ui.types';
/**
 * ChptCascader（CHPT 主題） - 級聯選擇
 *
 * 有層級的選項一欄一欄往右展開選：廠區 → 產線 → 機台、縣市 → 區 → 里。
 * v-model 是整條路徑的值陣列（['fab-a', 'smt', 'l1']），畫面顯示「FAB-A / SMT / Line 1」。
 *
 * - changeOnSelect：中間層也能當成答案（選到「SMT」就停）
 * - expandTrigger="hover"：滑過就展開下一層
 * - load(node)：子層用到才去查（節點沒有 children 且沒標 leaf: true 時視為還有下一層）
 *
 * 無障礙：
 *   - 觸發鈕開啟一個非模態 dialog，每一欄是一個 listbox（第 2 欄起以上一層的名稱命名）
 *   - ↑ ↓ 在同一欄移動、→ / Enter 進入下一層、← 回上一層、Home / End、Escape 關閉並歸還焦點
 *   - 有下一層的選項附帶「（有下一層）」給螢幕閱讀器
 */
export interface CascaderOption {
    value: string | number;
    label: string;
    children?: CascaderOption[];
    disabled?: boolean;
    /** 明確標示為葉節點（搭配 load 時用：沒有這個標記的節點都會嘗試載入下一層） */
    leaf?: boolean;
    [key: string]: any;
}
type Value = string | number;
interface ChptCascaderProps {
    /** v-model：路徑值陣列 */
    modelValue?: Value[] | null;
    options?: CascaderOption[];
    label?: string;
    placeholder?: string;
    /** 顯示時各層之間的分隔 */
    separator?: string;
    /** 顯示整條路徑；false 時只顯示最後一層 */
    showAllLevels?: boolean;
    /** 中間層也可以選 */
    changeOnSelect?: boolean;
    /** 展開下一層的方式 */
    expandTrigger?: 'click' | 'hover';
    /** 延遲載入子層 */
    load?: (node: CascaderOption, path: CascaderOption[]) => Promise<CascaderOption[]>;
    clearable?: boolean;
    disabled?: boolean;
    size?: ComponentSize;
    fullWidth?: boolean;
    errorText?: string;
    emptyText?: string;
}
declare function open(): Promise<void>;
declare var __VLS_13: {
    node: CascaderOption;
    level: number;
};
type __VLS_Slots = {} & {
    option?: (props: typeof __VLS_13) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptCascaderProps, {
    open: typeof open;
    close: () => void;
    getCheckedNodes: () => CascaderOption[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: Value[] | null, nodes: CascaderOption[]) => any;
    "update:modelValue": (value: Value[] | null) => any;
}, string, import("vue").PublicProps, Readonly<ChptCascaderProps> & Readonly<{
    onChange?: ((value: Value[] | null, nodes: CascaderOption[]) => any) | undefined;
    "onUpdate:modelValue"?: ((value: Value[] | null) => any) | undefined;
}>, {
    load: (node: CascaderOption, path: CascaderOption[]) => Promise<CascaderOption[]>;
    disabled: boolean;
    label: string;
    size: ComponentSize;
    fullWidth: boolean;
    modelValue: Value[] | null;
    placeholder: string;
    clearable: boolean;
    options: CascaderOption[];
    errorText: string;
    emptyText: string;
    separator: string;
    showAllLevels: boolean;
    changeOnSelect: boolean;
    expandTrigger: "click" | "hover";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
