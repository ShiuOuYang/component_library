import { type Asn, type AsnLineStatus, type AsnReceipt, type AsnRejectKind, type AsnTolerance } from '../shared/asnReceive';
type __VLS_Props = {
    /** 收貨紀錄（v-model） */
    modelValue: AsnReceipt[];
    /** 出貨通知 */
    asn: Asn;
    /** 多收 / 短收容許（%） */
    tolerance?: AsnTolerance;
    /** 標籤解析；回傳 qty 時直接收，否則輸入數量 */
    parse?: (code: string) => {
        part: string;
        qty?: number;
        lot?: string;
    } | null;
    /** 收貨人 */
    operator?: string;
    /** 標題 */
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃一張標籤 */
declare function scan(raw: string): AsnReceipt | null;
/** 確認輸入的數量 */
declare function confirmQty(): AsnReceipt | null;
/** 取消輸入數量 */
declare function cancel(): void;
/** 撤銷最後一箱 */
declare function undo(): AsnReceipt | null;
/** 完成收貨，送出差異清單 */
declare function finish(): {
    receipts: AsnReceipt[];
    discrepancies: AsnLineStatus[];
} | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    confirmQty: typeof confirmQty;
    cancel: typeof cancel;
    undo: typeof undo;
    finish: typeof finish;
    statuses: import("vue").ComputedRef<AsnLineStatus[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    undo: (receipt: AsnReceipt) => any;
    "update:modelValue": (receipts: AsnReceipt[]) => any;
    complete: (receipts: AsnReceipt[]) => any;
    reject: (kind: AsnRejectKind, code: string) => any;
    finish: (result: {
        receipts: AsnReceipt[];
        discrepancies: AsnLineStatus[];
    }) => any;
    receive: (receipt: AsnReceipt) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onUndo?: ((receipt: AsnReceipt) => any) | undefined;
    "onUpdate:modelValue"?: ((receipts: AsnReceipt[]) => any) | undefined;
    onComplete?: ((receipts: AsnReceipt[]) => any) | undefined;
    onReject?: ((kind: AsnRejectKind, code: string) => any) | undefined;
    onFinish?: ((result: {
        receipts: AsnReceipt[];
        discrepancies: AsnLineStatus[];
    }) => any) | undefined;
    onReceive?: ((receipt: AsnReceipt) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    tolerance: AsnTolerance;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    parse: (code: string) => {
        part: string;
        qty?: number;
        lot?: string;
    } | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
