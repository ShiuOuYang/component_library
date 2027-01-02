/**
 * ChptAvatar（CHPT 主題）- 大頭貼 / 頭像元件
 *
 * 特性：
 * - 支援圖片（src）或文字縮寫（name）兩種模式
 * - 尺寸 / 形狀（圓形、圓角方形）
 * - 可選線上狀態圓點
 * - 完整 Props 型別定義
 */
type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
type AvatarShape = 'circle' | 'square';
type AvatarVariant = 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
interface ChptAvatarProps {
    /** 圖片來源 */
    src?: string;
    /** 圖片替代文字 */
    alt?: string;
    /** 名稱（無圖時取縮寫） */
    name?: string;
    /** 尺寸 */
    size?: AvatarSize;
    /** 形狀 */
    shape?: AvatarShape;
    /** 文字頭像配色語意 */
    variant?: AvatarVariant;
    /** 是否顯示狀態圓點 */
    showStatus?: boolean;
    /** 狀態圓點色 class */
    statusColor?: string;
}
declare const __VLS_export: import("vue").DefineComponent<ChptAvatarProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptAvatarProps> & Readonly<{}>, {
    name: string;
    size: AvatarSize;
    variant: AvatarVariant;
    alt: string;
    src: string;
    shape: AvatarShape;
    showStatus: boolean;
    statusColor: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
