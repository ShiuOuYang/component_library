import { type AuthorizeContext } from './ChptAuthorize.vue';
import type { Operator } from '../shared/useOperator';
import { type ReprintCheck, type ReprintEntry, type ReprintReason } from '../shared/labelReprint';
export interface ReprintLabelInfo {
    /** 顯示的標題，例如料號、品名 */
    title?: string;
    /** 補充說明，例如工單、原始列印時間 */
    detail?: string;
    [key: string]: any;
}
type __VLS_Props = {
    /** 補印紀錄（v-model）；可以只放目前查到的序號 */
    modelValue: ReprintEntry[];
    /** 查標籤：回傳標籤資訊，或 null（沒有印過這個序號）；沒給時任何序號都可以補印 */
    lookup?: (serial: string) => ReprintLabelInfo | null | undefined | Promise<ReprintLabelInfo | null | undefined>;
    /** 補印原因；沒給時用內建的破損、印錯、遺失、脫落 */
    reasons?: Array<string | ReprintReason>;
    /** 免授權可以補印幾次 */
    free?: number;
    /** 最多補印幾次；0 不限 */
    max?: number;
    /** 主管驗證；沒給時需要授權的補印會送出 blocked */
    verify?: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>;
    /** 目前作業員（記在紀錄裡；也不能自己授權） */
    operator?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃描：平常是查序號；等待掃回舊標籤時是核對舊標籤 */
declare function scan(raw: string): Promise<ReprintCheck | null>;
/** 送出補印（原因已選）；回傳 check，或還需要掃回舊標籤 / 授權時回傳 null */
declare function confirm(why?: string): ReprintCheck | null;
declare function cancel(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    confirm: typeof confirm;
    cancel: typeof cancel;
    check: import("vue").ComputedRef<ReprintCheck | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    unknown: (serial: string) => any;
    scan: (serial: string, check: ReprintCheck, info: ReprintLabelInfo | null) => any;
    "update:modelValue": (history: ReprintEntry[]) => any;
    blocked: (check: ReprintCheck) => any;
    returned: (serial: string) => any;
    reprint: (entry: ReprintEntry, info: ReprintLabelInfo | null) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onUnknown?: ((serial: string) => any) | undefined;
    onScan?: ((serial: string, check: ReprintCheck, info: ReprintLabelInfo | null) => any) | undefined;
    "onUpdate:modelValue"?: ((history: ReprintEntry[]) => any) | undefined;
    onBlocked?: ((check: ReprintCheck) => any) | undefined;
    onReturned?: ((serial: string) => any) | undefined;
    onReprint?: ((entry: ReprintEntry, info: ReprintLabelInfo | null) => any) | undefined;
}>, {
    disabled: boolean;
    max: number;
    operator: string;
    manual: boolean;
    free: number;
    lookup: (serial: string) => ReprintLabelInfo | null | undefined | Promise<ReprintLabelInfo | null | undefined>;
    sound: boolean;
    listen: boolean;
    verify: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>;
    reasons: Array<string | ReprintReason>;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
