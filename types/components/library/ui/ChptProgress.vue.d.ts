/**
 * ChptProgress（CHPT 主題） - 進度條元件
 *
 * 特性：
 * - v-model 支援（百分比 0~100）
 * - 多種語意色、可調粗細
 * - 可選百分比標籤
 * - 完整 Props / Emits 型別定義
 */
type ProgressStatus = 'primary' | 'success' | 'warning' | 'danger' | 'info';
interface ChptProgressProps {
    /** v-model 值（0~100） */
    modelValue?: number;
    /** 狀態色 */
    status?: ProgressStatus;
    /** 進度條粗細（px） */
    strokeWidth?: number;
    /** 軌道底色 class */
    trackColor?: string;
    /** 是否顯示百分比標籤 */
    showLabel?: boolean;
    /** 進度條的無障礙名稱 */
    ariaLabel?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptProgressProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptProgressProps> & Readonly<{}>, {
    status: ProgressStatus;
    modelValue: number;
    ariaLabel: string;
    showLabel: boolean;
    strokeWidth: number;
    trackColor: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
