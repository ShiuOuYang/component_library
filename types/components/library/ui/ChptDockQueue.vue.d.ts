import { type Dock, type DockKind, type DockRejectKind, type DockVisit } from '../shared/dockQueue';
type __VLS_Props = {
    /** 車輛紀錄（v-model） */
    modelValue: DockVisit[];
    /** 月台 */
    docks: Dock[];
    /** 報到時預設的車種 */
    defaultKind?: DockKind;
    /** 等候超過幾分鐘標為過久（0 不標） */
    longWait?: number;
    title?: string;
    listen?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 報到 */
declare function checkIn(plate: string, visitKind?: DockKind, refNo?: string, carrier?: string): DockVisit | null;
/** 叫下一台車到這個月台 */
declare function callNext(dockId: string): DockVisit | null;
/** 車到位 */
declare function arrive(id: string): DockVisit | null;
/** 作業完成離開 */
declare function release(id: string): DockVisit | null;
/** 叫號後車沒來：退回隊伍（保留原本報到時間） */
declare function requeue(id: string): DockVisit | null;
/** 取消排隊中的車 */
declare function cancelVisit(id: string): DockVisit | null;
/** 掃描車牌：沒報到就報到；已叫號就到位；作業中就離開 */
declare function scan(raw: string): DockVisit | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    checkIn: typeof checkIn;
    callNext: typeof callNext;
    arrive: typeof arrive;
    release: typeof release;
    requeue: typeof requeue;
    cancel: typeof cancelVisit;
    stats: import("vue").ComputedRef<import("../core.js").DockStats>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    cancel: (visit: DockVisit) => any;
    call: (visit: DockVisit, dock: Dock) => any;
    "update:modelValue": (visits: DockVisit[]) => any;
    release: (visit: DockVisit) => any;
    reject: (kind: DockRejectKind, plate: string) => any;
    "check-in": (visit: DockVisit) => any;
    arrive: (visit: DockVisit) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onCancel?: ((visit: DockVisit) => any) | undefined;
    onCall?: ((visit: DockVisit, dock: Dock) => any) | undefined;
    "onUpdate:modelValue"?: ((visits: DockVisit[]) => any) | undefined;
    onRelease?: ((visit: DockVisit) => any) | undefined;
    onReject?: ((kind: DockRejectKind, plate: string) => any) | undefined;
    "onCheck-in"?: ((visit: DockVisit) => any) | undefined;
    onArrive?: ((visit: DockVisit) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    sound: boolean;
    listen: boolean;
    defaultKind: DockKind;
    longWait: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
