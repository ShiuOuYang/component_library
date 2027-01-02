import { type AuthorizeContext } from './ChptAuthorize.vue';
import type { Operator } from '../shared/useOperator';
import { type LotHoldEntry, type LotHoldState } from '../shared/lotHold';
type __VLS_Props = {
    /** 凍結 / 解除紀錄（v-model） */
    modelValue: LotHoldEntry[];
    /** 凍結原因選項 */
    reasons?: string[];
    /** 解除的判定結果選項 */
    releaseReasons?: string[];
    /** 有選項時必須選 */
    requireReason?: boolean;
    /** 顯示補充說明欄 */
    note?: boolean;
    /** 主管 / 品保驗證；給了解除要授權 */
    verify?: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>;
    /** 目前操作人（記在紀錄裡；也不能自己授權） */
    operator?: string;
    /** 顯示凍結中清單 */
    showList?: boolean;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
declare function scan(raw: string): LotHoldState | null;
/** 凍結目前的批號 */
declare function hold(why?: string): LotHoldEntry | null;
/** 解除目前的批號；給了 verify 時開授權視窗並回傳 null */
declare function release(why?: string): LotHoldEntry | null;
declare function cancel(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    hold: typeof hold;
    release: typeof release;
    cancel: typeof cancel;
    state: import("vue").ComputedRef<LotHoldState | null>;
    holds: import("vue").ComputedRef<LotHoldEntry[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    scan: (lot: string, state: LotHoldState) => any;
    "update:modelValue": (history: LotHoldEntry[]) => any;
    release: (entry: LotHoldEntry) => any;
    hold: (entry: LotHoldEntry) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onScan?: ((lot: string, state: LotHoldState) => any) | undefined;
    "onUpdate:modelValue"?: ((history: LotHoldEntry[]) => any) | undefined;
    onRelease?: ((entry: LotHoldEntry) => any) | undefined;
    onHold?: ((entry: LotHoldEntry) => any) | undefined;
}>, {
    disabled: boolean;
    operator: string;
    manual: boolean;
    note: boolean;
    sound: boolean;
    listen: boolean;
    verify: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>;
    reasons: string[];
    requireReason: boolean;
    showList: boolean;
    releaseReasons: string[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
