/**
 * ChptSegmented（CHPT 主題） - 分段控制器
 *
 * 用途：在 2~5 個互斥選項之間切換「檢視方式」—— 日 / 週 / 月、清單 / 卡片、
 * 良率 / 不良數。選項少、而且想讓所有選項一直看得到時，比下拉選單直覺。
 * 要切換的是「頁面內容區塊」時請用 ChptTabs。
 *
 * 鍵盤行為照 WAI-ARIA 的 radiogroup：整組只佔一個 Tab 停駐點，
 * ← → ↑ ↓ 在選項間移動並直接選取，Home / End 跳到頭尾；停用的選項會被略過。
 */
type SegmentValue = string | number;
export interface SegmentOption {
    label?: string;
    value: SegmentValue;
    /** Material Symbols 圖示名稱 */
    icon?: string;
    disabled?: boolean;
}
interface ChptSegmentedProps {
    /** v-model：目前選取的值 */
    modelValue?: SegmentValue;
    /** 選項；字串陣列時 label 與 value 相同 */
    options: (SegmentOption | SegmentValue)[];
    /** 尺寸（高度與按鈕同一套 control token） */
    size?: 'xs' | 'sm' | 'md' | 'lg';
    /** 撐滿容器寬度，選項平均分配 */
    block?: boolean;
    /** 整組禁用 */
    disabled?: boolean;
    /** 給螢幕閱讀器的群組名稱（畫面上沒有標籤時務必提供） */
    ariaLabel?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptSegmentedProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (value: SegmentValue) => any;
    "update:modelValue": (value: SegmentValue) => any;
}, string, import("vue").PublicProps, Readonly<ChptSegmentedProps> & Readonly<{
    onChange?: ((value: SegmentValue) => any) | undefined;
    "onUpdate:modelValue"?: ((value: SegmentValue) => any) | undefined;
}>, {
    disabled: boolean;
    size: "xs" | "sm" | "md" | "lg";
    modelValue: SegmentValue;
    block: boolean;
    ariaLabel: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
