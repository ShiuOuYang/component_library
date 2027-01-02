export interface AvatarGroupItem {
    /** 識別值（預設用 name） */
    key?: string | number;
    /** 姓名：沒圖片時取縮寫，也是頭像的名稱與提示 */
    name?: string;
    /** 圖片 */
    src?: string;
    /** 圖片替代文字（沒給時用 name） */
    alt?: string;
    /** 文字頭像配色 */
    variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
}
type __VLS_Props = {
    /** 成員 */
    items?: AvatarGroupItem[];
    /** 最多顯示幾個頭像（含「+N」）；0 或不設為全部顯示 */
    max?: number;
    /** 群組名稱（例如「負責人」）；預設語系「成員」 */
    label?: string;
    /** 尺寸 */
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
    /** 形狀 */
    shape?: 'circle' | 'square';
    /** 頭像重疊程度：tight 疊得多、normal 一般、none 不重疊 */
    spacing?: 'tight' | 'normal' | 'none';
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    label: string;
    items: AvatarGroupItem[];
    max: number;
    size: "xs" | "sm" | "md" | "lg" | "xl";
    shape: "circle" | "square";
    spacing: "tight" | "normal" | "none";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
