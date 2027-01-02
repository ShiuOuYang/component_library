import { type RetainMode, type RetainRejectKind, type RetainSample } from '../shared/sampleRetain';
type __VLS_Props = {
    /** 留樣紀錄（v-model） */
    modelValue: RetainSample[];
    /** 保存天數 */
    retainDays?: number;
    /** 限定儲位；null 時任何儲位條碼都接受 */
    locations?: string[] | null;
    /** 同一批可以留多份 */
    allowMultiple?: boolean;
    /** 幾天內到期算快到期 */
    dueSoonDays?: number;
    /** 今天（YYYY-MM-DD）；沒給用裝置日期 */
    today?: string;
    /** 登記人 */
    operator?: string;
    /** 標題 */
    title?: string;
    /** 最近登記顯示幾筆 */
    recentMax?: number;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
declare function setMode(m: RetainMode): void;
/** 直接登記一份留樣（不經掃描） */
declare function register(lot: string, location: string): RetainSample | null;
/** 記錄銷毀 */
declare function dispose(id: string): RetainSample | null;
/** 全部待銷毀的一次銷毀 */
declare function disposeAll(): RetainSample[];
/** 掃一個條碼：依模式當作批號或儲位 */
declare function scan(raw: string): RetainSample | RetainSample[] | null;
/** 取消目前待掃儲位的批號 */
declare function cancel(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    register: typeof register;
    dispose: typeof dispose;
    disposeAll: typeof disposeAll;
    cancel: typeof cancel;
    setMode: typeof setMode;
    mode: import("vue").Ref<RetainMode, RetainMode>;
    pending: import("vue").Ref<string | null, string | null>;
    summary: import("vue").ComputedRef<import("../core.js").RetainSummary>;
    due: import("vue").ComputedRef<RetainSample[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (samples: RetainSample[]) => any;
    reject: (kind: "notFound" | RetainRejectKind | "notDue", code: string) => any;
    lookup: (lot: string, samples: RetainSample[]) => any;
    register: (sample: RetainSample) => any;
    dispose: (sample: RetainSample) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((samples: RetainSample[]) => any) | undefined;
    onReject?: ((kind: "notFound" | RetainRejectKind | "notDue", code: string) => any) | undefined;
    onLookup?: ((lot: string, samples: RetainSample[]) => any) | undefined;
    onRegister?: ((sample: RetainSample) => any) | undefined;
    onDispose?: ((sample: RetainSample) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    today: string;
    recentMax: number;
    sound: boolean;
    listen: boolean;
    locations: string[] | null;
    retainDays: number;
    allowMultiple: boolean;
    dueSoonDays: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
