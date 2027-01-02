import type { ColorVariant } from '../shared/types/ui.types';
/**
 * ChptSwitch（CHPT 主題） - 開關切換元件
 *
 * 特性：
 * - v-model（Boolean）支援
 * - 完整 Props / Emits 型別定義
 * - 尺寸與顏色語意
 */
type SwitchSize = 'sm' | 'md' | 'lg';
interface ChptSwitchProps {
    /** v-model 值 */
    modelValue?: boolean;
    /** Label */
    label?: string;
    /** 尺寸 */
    size?: SwitchSize;
    /** 顏色語意 */
    color?: ColorVariant;
    /** 是否禁用 */
    disabled?: boolean;
    /** 沒有 label 時的無障礙名稱 */
    ariaLabel?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptSwitchProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: boolean) => any;
    "update:modelValue": (value: boolean) => any;
}, string, import("vue").PublicProps, Readonly<ChptSwitchProps> & Readonly<{
    onChange?: ((value: boolean) => any) | undefined;
    "onUpdate:modelValue"?: ((value: boolean) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    size: SwitchSize;
    color: ColorVariant;
    modelValue: boolean;
    ariaLabel: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
