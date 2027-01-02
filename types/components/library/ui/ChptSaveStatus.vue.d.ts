import { type TimeInput } from '../shared/relativeTime';
import type { AutosaveStatus, SaveStatusSource } from '../shared/useAutosave';
type __VLS_Props = {
    /** useAutosave 的回傳值（或同樣形狀的物件） */
    state?: SaveStatusSource | null;
    /** 不用 state 時直接給狀態 */
    status?: AutosaveStatus;
    /** 最後儲存時間（不用 state 時） */
    savedAt?: TimeInput | null;
    /** 錯誤（不用 state 時）；Error 取 message 顯示在提示 */
    error?: unknown;
    /** 沒有變更也還沒存過時也顯示（顯示「已儲存」） */
    showIdle?: boolean;
    /** 失敗時顯示「重試」按鈕 */
    retryable?: boolean;
    size?: 'sm' | 'md';
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    retry: () => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onRetry?: (() => any) | undefined;
}>, {
    error: undefined;
    status: AutosaveStatus;
    size: "sm" | "md";
    state: SaveStatusSource | null;
    savedAt: TimeInput | null;
    showIdle: boolean;
    retryable: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
