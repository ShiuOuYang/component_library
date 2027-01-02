import type { ColorVariant, Direction } from '../shared/types/ui.types';
/**
 * ChptRadio（CHPT 主題） - 單選群組元件
 *
 * 特性：
 * - v-model 支援
 * - 物件選項（label / value / disabled）
 * - 完整 Props / Emits 型別
 * - 同時支援 String | Number | Boolean 值
 * - role="radiogroup"（ariaLabel 給群組名稱）；原生 radio 同名，← → ↑ ↓ 切換由瀏覽器處理
 * - 鍵盤焦點畫在外圈（輸入框本身透明）；錯誤訊息以 aria-describedby 關聯
 */
export interface ChptRadioItem {
    label: string;
    value: string | number | boolean;
    disabled?: boolean;
}
export interface ChptRadioProps {
    /** v-model 值 */
    modelValue?: string | number | boolean;
    /** 選項清單 */
    items?: ChptRadioItem[];
    /** radio group name */
    name?: string;
    /** 尺寸（3~6 代表 px） */
    size?: '3' | '4' | '5' | '6';
    /** 顏色語意 */
    color?: ColorVariant;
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
    /** 群組的無障礙名稱 */
    ariaLabel?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptRadioProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: string | number | boolean, item: ChptRadioItem) => any;
    "update:modelValue": (value: string | number | boolean | null) => any;
}, string, import("vue").PublicProps, Readonly<ChptRadioProps> & Readonly<{
    onChange?: ((value: string | number | boolean, item: ChptRadioItem) => any) | undefined;
    "onUpdate:modelValue"?: ((value: string | number | boolean | null) => any) | undefined;
}>, {
    name: string;
    items: ChptRadioItem[];
    size: "3" | "4" | "5" | "6";
    color: ColorVariant;
    modelValue: string | number | boolean;
    errors: string[];
    ariaLabel: string;
    isLabelShow: boolean;
    labelSize: string;
    labelColor: string;
    direction: Direction;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
