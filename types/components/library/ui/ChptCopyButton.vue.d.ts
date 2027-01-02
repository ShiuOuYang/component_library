/**
 * ChptCopyButton（CHPT 主題） - 複製到剪貼簿
 *
 * 放在工單號、序號、API 金鑰、程式碼旁邊。按下後圖示變勾勾 2 秒，並以 live region 報讀「已複製」。
 *
 * 用 useClipboard：navigator.clipboard 不支援（非 https、舊瀏覽器）或被擋時退回 execCommand('copy')，
 * 兩者都失敗才顯示錯誤圖示並送出 error 事件。
 */
interface ChptCopyButtonProps {
    /** 要複製的文字 */
    text: string;
    /** 按鈕上的文字；不給時只有圖示 */
    label?: string;
    /** 只有圖示時，螢幕閱讀器要唸的對象（「工單號」）；不給時唸出內容本身 */
    subject?: string;
    tooltip?: string;
    copiedText?: string;
    /** 「已複製」狀態維持多久（ms） */
    resetAfter?: number;
    disabled?: boolean;
}
declare function copy(): Promise<void>;
declare const __VLS_export: import("vue").DefineComponent<ChptCopyButtonProps, {
    copy: typeof copy;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    copy: (text: string) => any;
    error: (error: unknown) => any;
}, string, import("vue").PublicProps, Readonly<ChptCopyButtonProps> & Readonly<{
    onCopy?: ((text: string) => any) | undefined;
    onError?: ((error: unknown) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    tooltip: string;
    subject: string;
    copiedText: string;
    resetAfter: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
