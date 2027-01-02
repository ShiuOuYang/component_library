import { type CartonLabel, type ShipmentLine, type ShipmentRejectKind, type ShipmentScan } from '../shared/shipmentCheck';
type __VLS_Props = {
    /** 已掃的箱（v-model） */
    modelValue: ShipmentScan[];
    /** 出貨單明細 */
    lines: ShipmentLine[];
    /** 箱標籤解析；回傳 null 為讀不到。預設 `箱號|料號|數量` */
    parse?: (code: string) => CartonLabel | null;
    /** 允許超過出貨數量 */
    allowOver?: boolean;
    /** 標題，例如出貨單號 */
    title?: string;
    /** 作業員（記在紀錄裡） */
    operator?: string;
    /** 顯示已掃的箱 */
    showCartons?: boolean;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃一箱 */
declare function scan(raw: string): ShipmentScan | null;
/** 移除一箱（掃錯時） */
declare function remove(id: string): ShipmentScan | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    remove: typeof remove;
    progress: import("vue").ComputedRef<import("../core.js").ShipmentLineProgress[]>;
    summary: import("vue").ComputedRef<import("../core.js").ShipmentSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    scan: (scan: ShipmentScan, line: ShipmentLine) => any;
    "update:modelValue": (scans: ShipmentScan[]) => any;
    remove: (scan: ShipmentScan) => any;
    complete: () => any;
    reject: (kind: ShipmentRejectKind, code: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onScan?: ((scan: ShipmentScan, line: ShipmentLine) => any) | undefined;
    "onUpdate:modelValue"?: ((scans: ShipmentScan[]) => any) | undefined;
    onRemove?: ((scan: ShipmentScan) => any) | undefined;
    onComplete?: (() => any) | undefined;
    onReject?: ((kind: ShipmentRejectKind, code: string) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    parse: (code: string) => CartonLabel | null;
    allowOver: boolean;
    showCartons: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
