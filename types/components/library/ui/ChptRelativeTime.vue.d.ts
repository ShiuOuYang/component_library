import { type TimeInput } from '../shared/relativeTime';
type __VLS_Props = {
    /** 時間：Date、毫秒或 ISO 字串 */
    value?: TimeInput | null;
    /** 固定的「現在」（測試、伺服器時間校正用）；不給時自動更新 */
    now?: TimeInput | null;
    /** 相差超過這麼多毫秒改顯示日期；0 為一律相對時間 */
    maxRelative?: number;
    /** auto：「昨天」；always：「1 天前」 */
    numeric?: 'auto' | 'always';
    /** 改顯示日期時的格式（Intl.DateTimeFormat 選項） */
    dateFormat?: Intl.DateTimeFormatOptions;
    /** 滑過時顯示完整日期時間 */
    showTitle?: boolean;
    /** 時間無效時顯示的文字 */
    fallback?: string;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    value: TimeInput | null;
    numeric: "auto" | "always";
    now: TimeInput | null;
    maxRelative: number;
    dateFormat: Intl.DateTimeFormatOptions;
    showTitle: boolean;
    fallback: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
