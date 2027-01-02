import { type BindRejectKind, type Carrier, type CarrierBinding } from '../shared/carrierBind';
type __VLS_Props = {
    /** 綁定紀錄（v-model） */
    modelValue: CarrierBinding[];
    /** bind 綁定、unbind 解綁 */
    mode?: 'bind' | 'unbind';
    /** 已知的載具；掃到這些條碼就當作載具 */
    carriers?: Carrier[];
    /** 載具條碼規則（* 為萬用字元），例如 'TR-*' */
    carrierPattern?: string;
    /** 預設容量；0 不限 */
    capacity?: number;
    /** 序號已綁在別的載具時直接移過來 */
    allowMove?: boolean;
    /** 標題 */
    title?: string;
    /** 作業員（記在紀錄裡） */
    operator?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 結束目前的載具 */
declare function close(): void;
/** 解綁單一序號 */
declare function unbindSerial(serial: string): CarrierBinding | null;
/** 整個載具解綁 */
declare function unbindCarrier(carrier: string): CarrierBinding[];
/** 掃描：載具條碼 → 換到這個載具；其他 → 序號（綁定或解綁） */
declare function scan(raw: string): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    close: typeof close;
    unbindSerial: typeof unbindSerial;
    unbindCarrier: typeof unbindCarrier;
    current: import("vue").Ref<string | null, string | null>;
    contents: import("vue").ComputedRef<CarrierBinding[]>;
    summary: import("vue").ComputedRef<import("../core.js").CarrierSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    full: (carrier: string) => any;
    "update:modelValue": (bindings: CarrierBinding[]) => any;
    bind: (binding: CarrierBinding, carrier: string) => any;
    reject: (kind: BindRejectKind, serial: string, carrier: string) => any;
    carrier: (carrier: string) => any;
    unbind: (removed: CarrierBinding[], carrier: string | null) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFull?: ((carrier: string) => any) | undefined;
    "onUpdate:modelValue"?: ((bindings: CarrierBinding[]) => any) | undefined;
    onBind?: ((binding: CarrierBinding, carrier: string) => any) | undefined;
    onReject?: ((kind: BindRejectKind, serial: string, carrier: string) => any) | undefined;
    onCarrier?: ((carrier: string) => any) | undefined;
    onUnbind?: ((removed: CarrierBinding[], carrier: string | null) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    mode: "bind" | "unbind";
    manual: boolean;
    sound: boolean;
    listen: boolean;
    carriers: Carrier[];
    carrierPattern: string;
    capacity: number;
    allowMove: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
