import { type AuthorizeContext } from './ChptAuthorize.vue';
import type { Operator } from '../shared/useOperator';
import { type ReworkCheck, type ReworkEntry } from '../shared/reworkLimit';
type __VLS_Props = {
    /** 重工紀錄（v-model）；可以只放目前查到的序號 */
    modelValue: ReworkEntry[];
    /** 每個序號最多重工幾次；0 不限 */
    max?: number;
    /** 重工原因選項 */
    reasons?: string[];
    /** 有原因選項時必須選 */
    requireReason?: boolean;
    /** 站別（記在紀錄裡） */
    station?: string;
    /** 目前作業員（記在紀錄裡；也不能自己放行） */
    operator?: string;
    /** 主管驗證；給了才有「主管放行」 */
    verify?: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>;
    /** 監聽掃描槍 */
    listen?: boolean;
    /** 顯示手動輸入 */
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
declare function scan(raw: string): ReworkCheck | null;
/** 記一筆重工；已達上限時回傳 null（要放行請用主管授權） */
declare function record(why?: string): ReworkEntry | null;
declare function cancel(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    record: typeof record;
    cancel: typeof cancel;
    check: import("vue").ComputedRef<ReworkCheck | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    scan: (serial: string, check: ReworkCheck) => any;
    "update:modelValue": (history: ReworkEntry[]) => any;
    scrap: (check: ReworkCheck) => any;
    exceeded: (check: ReworkCheck) => any;
    rework: (entry: ReworkEntry, check: ReworkCheck) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onScan?: ((serial: string, check: ReworkCheck) => any) | undefined;
    "onUpdate:modelValue"?: ((history: ReworkEntry[]) => any) | undefined;
    onScrap?: ((check: ReworkCheck) => any) | undefined;
    onExceeded?: ((check: ReworkCheck) => any) | undefined;
    onRework?: ((entry: ReworkEntry, check: ReworkCheck) => any) | undefined;
}>, {
    disabled: boolean;
    max: number;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    verify: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>;
    station: string;
    reasons: string[];
    requireReason: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
