import { type KanbanCard, type ReplenishRequest } from '../shared/kanbanReplenish';
type __VLS_Props = {
    /** 補料需求（v-model） */
    modelValue: ReplenishRequest[];
    /** 看板卡 */
    cards: KanbanCard[];
    /** request 線邊叫料、deliver 送料結案 */
    mode?: 'request' | 'deliver';
    /** 補料時限（毫秒），超過算逾期 */
    leadTime?: number;
    /** request 模式也可以在清單按「送達」 */
    allowDeliver?: boolean;
    /** 標題 */
    title?: string;
    /** 目前操作人（記在紀錄裡） */
    operator?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃看板卡：request 模式叫料、deliver 模式結案 */
declare function scan(raw: string): ReplenishRequest | null;
/** 送達結案 */
declare function deliver(id: string): ReplenishRequest | null;
/** 取消需求（叫錯料） */
declare function cancel(id: string): ReplenishRequest | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    deliver: typeof deliver;
    cancel: typeof cancel;
    open: import("vue").ComputedRef<ReplenishRequest[]>;
    summary: import("vue").ComputedRef<import("../core.js").ReplenishSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    cancel: (request: ReplenishRequest) => any;
    duplicate: (request: ReplenishRequest, card: KanbanCard) => any;
    unknown: (code: string) => any;
    "update:modelValue": (requests: ReplenishRequest[]) => any;
    late: (request: ReplenishRequest, card: KanbanCard | null) => any;
    request: (request: ReplenishRequest, card: KanbanCard) => any;
    deliver: (request: ReplenishRequest, card: KanbanCard | null) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onCancel?: ((request: ReplenishRequest) => any) | undefined;
    onDuplicate?: ((request: ReplenishRequest, card: KanbanCard) => any) | undefined;
    onUnknown?: ((code: string) => any) | undefined;
    "onUpdate:modelValue"?: ((requests: ReplenishRequest[]) => any) | undefined;
    onLate?: ((request: ReplenishRequest, card: KanbanCard | null) => any) | undefined;
    onRequest?: ((request: ReplenishRequest, card: KanbanCard) => any) | undefined;
    onDeliver?: ((request: ReplenishRequest, card: KanbanCard | null) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    mode: "request" | "deliver";
    manual: boolean;
    sound: boolean;
    listen: boolean;
    leadTime: number;
    allowDeliver: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
