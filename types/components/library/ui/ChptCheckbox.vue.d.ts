import type { Direction } from '../shared/types/ui.types';
/**
 * ChptCheckbox（CHPT 主題） - 多選核取方塊元件
 *
 * 特性：
 * - v-model（陣列）支援
 * - 物件選項（label / value / disabled）
 * - checkAll：最前面加一個「全選」，部分勾選時顯示半選（aria-checked="mixed"）；只會動到沒有停用的選項
 * - min / max：勾到上限時其餘選項停用；剩下限數量時已勾的選項不能再取消
 * - 顏色預設跟著主題（accent）；勾選狀態在深色模式也看得清楚
 * - 直排（direction 不是 'row'）上百個時，捲到附近才畫，不用另外設定
 */
export interface ChptCheckboxItem {
    label: string;
    value: string | number | boolean;
    disabled?: boolean;
}
export interface ChptCheckboxProps {
    /** v-model 值（選中的 value 陣列） */
    modelValue?: Array<string | number | boolean>;
    /** 選項清單 */
    items?: ChptCheckboxItem[];
    /** 方框尺寸（Tailwind spacing 單位：4 = 16px） */
    size?: string;
    /**
     * 勾選時的背景色（主題色名，例如 'success-solid'；會組成 bg-{color}，主題色名一定有產生）。
     * 沒給時用主題的 accent；建議不要給，讓深淺色模式自動正確
     */
    bgColor?: string;
    /** 勾選時的邊框色（主題色名）；沒給時同 bgColor */
    borderColor?: string;
    /** 錯誤陣列 */
    errors?: string[];
    /** 是否顯示 label */
    isLabelShow?: boolean;
    /** label 尺寸 class */
    labelSize?: string;
    /** label 顏色 class */
    labelColor?: string;
    /** 方向 */
    direction?: Direction;
    /** 顯示「全選」 */
    checkAll?: boolean;
    /** 全選的文字（預設語系） */
    checkAllLabel?: string;
    /** 最少勾幾個（0 = 不限） */
    min?: number;
    /** 最多勾幾個（0 = 不限） */
    max?: number;
    /** 群組的無障礙名稱 */
    ariaLabel?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptCheckboxProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    click: (item: ChptCheckboxItem) => any;
    change: (value: (string | number | boolean)[], item: ChptCheckboxItem | null) => any;
    "update:modelValue": (value: (string | number | boolean)[]) => any;
}, string, import("vue").PublicProps, Readonly<ChptCheckboxProps> & Readonly<{
    onClick?: ((item: ChptCheckboxItem) => any) | undefined;
    onChange?: ((value: (string | number | boolean)[], item: ChptCheckboxItem | null) => any) | undefined;
    "onUpdate:modelValue"?: ((value: (string | number | boolean)[]) => any) | undefined;
}>, {
    items: ChptCheckboxItem[];
    min: number;
    max: number;
    size: string;
    modelValue: Array<string | number | boolean>;
    errors: string[];
    ariaLabel: string;
    isLabelShow: boolean;
    labelSize: string;
    labelColor: string;
    direction: Direction;
    bgColor: string;
    borderColor: string;
    checkAll: boolean;
    checkAllLabel: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
