import { type MaterialItem, type MaterialReturn, type ReturnReason } from '../shared/materialReturn';
type __VLS_Props = {
    /** 退料紀錄（v-model） */
    modelValue: MaterialReturn[];
    /** 依條碼查料捲；回傳 null 為查無。沒給時解析標籤 `料捲|料號|批號|數量`（數量為發料數量） */
    lookup?: (code: string) => MaterialItem | null | undefined | Promise<MaterialItem | null | undefined>;
    /** 退料原因；沒給時用預設（剩料、不良、錯料、工單結案） */
    reasons?: ReturnReason[];
    /** 標題 */
    title?: string;
    /** 作業員（記在紀錄裡） */
    operator?: string;
    /** 顯示今天的退料清單 */
    showList?: boolean;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
type Phase = 'idle' | 'looking' | 'form' | 'done';
/** 掃描料捲標籤 */
declare function scan(raw: string): Promise<void>;
/** 確認退料；可以直接帶入數量、原因與備註 */
declare function submit(input?: {
    qty?: number;
    reason?: string;
    note?: string;
}): MaterialReturn | null;
declare function cancel(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    submit: typeof submit;
    cancel: typeof cancel;
    item: import("vue").ShallowRef<MaterialItem | null, MaterialItem | null>;
    phase: import("vue").Ref<Phase, Phase>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (records: MaterialReturn[]) => any;
    return: (record: MaterialReturn, item: MaterialItem) => any;
    reject: (kind: "unknown" | "returned", code: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((records: MaterialReturn[]) => any) | undefined;
    onReturn?: ((record: MaterialReturn, item: MaterialItem) => any) | undefined;
    onReject?: ((kind: "unknown" | "returned", code: string) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    lookup: (code: string) => MaterialItem | null | undefined | Promise<MaterialItem | null | undefined>;
    sound: boolean;
    listen: boolean;
    reasons: ReturnReason[];
    showList: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
