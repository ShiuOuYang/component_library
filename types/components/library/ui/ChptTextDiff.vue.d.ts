export type TextDiffMode = 'auto' | 'split' | 'unified';
type __VLS_Props = {
    /** 修改前 */
    left: string;
    /** 修改後 */
    right: string;
    leftTitle?: string;
    rightTitle?: string;
    /** 檢視方式；auto：寬度 640px 以上並排，否則合併 */
    mode?: TextDiffMode;
    /** 變更前後保留幾行，其餘摺疊；-1 不摺疊 */
    context?: number;
    /** 預設是否忽略空白（工具列可切換） */
    ignoreWhitespace?: boolean;
    ignoreCase?: boolean;
    /** 長行自動換行；false 時水平捲動 */
    wrap?: boolean;
    /** 內容區最大高度（超過時捲動），例如 400 或 '60vh' */
    maxHeight?: number | string;
    /** 顯示工具列（統計、檢視方式、忽略空白、上一處 / 下一處） */
    toolbar?: boolean;
    /** 整個區塊的無障礙名稱 */
    label?: string;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    /** 跳到下一處變更 */
    next: () => void;
    /** 跳到上一處變更 */
    prev: () => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    label: string;
    toolbar: boolean;
    mode: TextDiffMode;
    ignoreCase: boolean;
    maxHeight: number | string;
    leftTitle: string;
    rightTitle: string;
    context: number;
    ignoreWhitespace: boolean;
    wrap: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
