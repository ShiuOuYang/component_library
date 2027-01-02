import { type AuthorizeContext, type AuthorizeReason, type AuthorizeResult } from './ChptAuthorize.vue';
import type { Operator } from '../shared/useOperator';
import { type NgLockState, type NgRecord } from '../shared/ngLock';
export interface NgUnlockInfo {
    /** 解鎖前的狀態 */
    state: NgLockState;
    /** 這一輪（上次解鎖到鎖機）的紀錄 */
    records: NgRecord[];
    /** 主管授權結果；用 unlock() 直接解鎖時為 null */
    authorization: AuthorizeResult | null;
}
type __VLS_Props = {
    /** 上次解鎖之後的判定紀錄（解鎖時清空） */
    modelValue: NgRecord[];
    /** 連續幾件不良鎖機；0 不用這條 */
    consecutive?: number;
    /** 看最近幾件；0 不用這條 */
    window?: number;
    /** 最近 window 件裡不良達幾件鎖機 */
    maxNg?: number;
    /** 站別或機台名稱 */
    label?: string;
    /** 主管驗證；給了就用內建的授權視窗解鎖，沒給時送出 request-unlock 由外部處理 */
    verify?: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>;
    /** 解鎖原因選項 */
    reasons?: Array<string | AuthorizeReason>;
    /** 目前作業員工號：不能自己解鎖 */
    requester?: string;
    /** 顯示 OK / NG 按鈕（判定來自設備時可以關掉，改用 ok() / ng()） */
    showButtons?: boolean;
    /** 顯示最近幾件 */
    recentCount?: number;
    sound?: boolean;
    disabled?: boolean;
};
declare function record(ok: boolean, code?: string, reason?: string): boolean;
declare function requestUnlock(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    ok: (code?: string) => boolean;
    ng: (code?: string, reason?: string) => boolean;
    record: typeof record;
    unlock: () => boolean;
    requestUnlock: typeof requestUnlock;
    state: import("vue").ComputedRef<NgLockState>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    lock: (state: NgLockState, records: NgRecord[]) => any;
    record: (record: NgRecord) => any;
    "update:modelValue": (records: NgRecord[]) => any;
    unlock: (info: NgUnlockInfo) => any;
    blocked: (record: NgRecord) => any;
    "request-unlock": (state: NgLockState) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onLock?: ((state: NgLockState, records: NgRecord[]) => any) | undefined;
    onRecord?: ((record: NgRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: NgRecord[]) => any) | undefined;
    onUnlock?: ((info: NgUnlockInfo) => any) | undefined;
    onBlocked?: ((record: NgRecord) => any) | undefined;
    "onRequest-unlock"?: ((state: NgLockState) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    window: number;
    sound: boolean;
    verify: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>;
    recentCount: number;
    reasons: Array<string | AuthorizeReason>;
    requester: string;
    consecutive: number;
    maxNg: number;
    showButtons: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
