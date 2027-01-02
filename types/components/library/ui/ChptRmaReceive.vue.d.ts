import type { ReasonCode } from '../shared/reasonCodes';
import { type RmaOrder, type RmaReceipt, type RmaRejectKind } from '../shared/rmaReceive';
type __VLS_Props = {
    /** 收貨紀錄（v-model） */
    modelValue: RmaReceipt[];
    /** RMA 單 */
    order: RmaOrder;
    /** 故障現象；空陣列時不詢問 */
    symptoms?: ReasonCode[];
    /** 故障現象常用清單的 localStorage key；false 不記 */
    symptomStorageKey?: string | false;
    /** 保固天數（RMA 單沒有給時） */
    warrantyDays?: number;
    /** 今天（YYYY-MM-DD）；沒給用裝置日期 */
    today?: string;
    /** 收貨人 */
    operator?: string;
    /** RMA 單上沒有的品項可以確認後收下 */
    allowUnexpected?: boolean;
    /** 標題 */
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃一個序號或料號 */
declare function scan(raw: string): RmaReceipt | null;
/** 選故障現象，記錄收貨 */
declare function chooseSymptom(code: string): RmaReceipt | null;
/** 收下 RMA 單上沒有的品項 */
declare function acceptUnexpected(): RmaReceipt | null;
/** 取消目前這件 */
declare function cancel(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    chooseSymptom: typeof chooseSymptom;
    acceptUnexpected: typeof acceptUnexpected;
    cancel: typeof cancel;
    progress: import("vue").ComputedRef<import("../core.js").RmaProgress>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (receipts: RmaReceipt[]) => any;
    complete: (receipts: RmaReceipt[]) => any;
    reject: (kind: RmaRejectKind, code: string) => any;
    receive: (receipt: RmaReceipt) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((receipts: RmaReceipt[]) => any) | undefined;
    onComplete?: ((receipts: RmaReceipt[]) => any) | undefined;
    onReject?: ((kind: RmaRejectKind, code: string) => any) | undefined;
    onReceive?: ((receipt: RmaReceipt) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    today: string;
    sound: boolean;
    listen: boolean;
    symptoms: ReasonCode[];
    symptomStorageKey: string | false;
    warrantyDays: number;
    allowUnexpected: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
