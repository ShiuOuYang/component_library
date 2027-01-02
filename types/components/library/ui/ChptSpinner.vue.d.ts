import type { ColorVariant } from '../shared/types/ui.types';
/**
 * ChptSpinner（CHPT 主題） - 載入指示器
 *
 * 特性：
 * - 可調尺寸、顏色、可選文字
 * - loading 為 false 時不渲染
 * - 完整 Props 型別定義
 */
interface ChptSpinnerProps {
    /** 是否載入中 */
    loading?: boolean;
    /** 尺寸（px） */
    size?: number | string;
    /** 可選文字 */
    text?: string;
    /** 圖示顏色：語意名稱（'success'…）或文字顏色的 class；不給時跟著外層的文字顏色 */
    color?: ColorVariant | (string & {});
    /** 是否全寬 */
    fullWidth?: boolean;
    /** 置中顯示（文字在圖示下方） */
    center?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptSpinnerProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptSpinnerProps> & Readonly<{}>, {
    text: string;
    loading: boolean;
    size: number | string;
    color: ColorVariant | (string & {});
    fullWidth: boolean;
    center: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
