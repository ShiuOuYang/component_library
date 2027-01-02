import type { ComponentSize } from '../shared/types/ui.types';
/**
 * ChptColorPicker（CHPT 主題） - 顏色選擇
 *
 * v-model 是 #rrggbb（小寫六碼）或 null。
 * 面板裡三種選法：瀏覽器原生的調色盤、直接打色碼、點預設色。
 *
 * 取色本身交給原生 <input type="color">：各瀏覽器 / 作業系統都有完整的取色器
 * （含滴管），而且鍵盤與螢幕閱讀器都能用 —— 自己畫一個 HSV 面板很難做到同樣程度。
 *
 * 色碼輸入接受 #abc、abc、#AABBCC，一律正規化成 #aabbcc。
 */
interface ChptColorPickerProps {
    modelValue?: string | null;
    /** 預設色（任何可解析的 #hex） */
    presets?: string[];
    label?: string;
    /** 按鈕上顯示色碼文字 */
    showText?: boolean;
    clearable?: boolean;
    disabled?: boolean;
    size?: ComponentSize;
    fullWidth?: boolean;
    errorText?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptColorPickerProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: string | null) => any;
    "update:modelValue": (value: string | null) => any;
}, string, import("vue").PublicProps, Readonly<ChptColorPickerProps> & Readonly<{
    onChange?: ((value: string | null) => any) | undefined;
    "onUpdate:modelValue"?: ((value: string | null) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    size: ComponentSize;
    fullWidth: boolean;
    modelValue: string | null;
    clearable: boolean;
    errorText: string;
    presets: string[];
    showText: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
