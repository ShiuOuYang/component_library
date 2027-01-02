import { type PutawayTask } from '../shared/putaway';
export type PutawayRejectReason = 'unknown' | 'done' | 'wrong-location' | 'wrong-item' | 'empty-location';
type __VLS_Props = {
    /** 任務清單 */
    modelValue: PutawayTask[];
    /** putaway：先掃物品再掃儲位；pick：先掃儲位再掃物品 */
    mode?: 'putaway' | 'pick';
    /** 儲位滿了可以改放別處（上架時） */
    allowRedirect?: boolean;
    /** 顯示任務清單 */
    showList?: boolean;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 處理一個掃描（物品或儲位）；完成一個任務時回傳 true */
declare function scan(raw: string): boolean;
declare function cancel(): void;
declare function undo(id: string): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    cancel: typeof cancel;
    undo: typeof undo;
    active: import("vue").ComputedRef<PutawayTask | null>;
    activeLocation: import("vue").Ref<string | null, string | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (tasks: PutawayTask[]) => any;
    undo: (task: PutawayTask) => any;
    confirm: (task: PutawayTask, location: string, redirected: boolean) => any;
    "update:modelValue": (tasks: PutawayTask[]) => any;
    complete: (tasks: PutawayTask[]) => any;
    reject: (code: string, reason: PutawayRejectReason, expected: string | null) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSelect?: ((tasks: PutawayTask[]) => any) | undefined;
    onUndo?: ((task: PutawayTask) => any) | undefined;
    onConfirm?: ((task: PutawayTask, location: string, redirected: boolean) => any) | undefined;
    "onUpdate:modelValue"?: ((tasks: PutawayTask[]) => any) | undefined;
    onComplete?: ((tasks: PutawayTask[]) => any) | undefined;
    onReject?: ((code: string, reason: PutawayRejectReason, expected: string | null) => any) | undefined;
}>, {
    disabled: boolean;
    mode: "putaway" | "pick";
    manual: boolean;
    sound: boolean;
    listen: boolean;
    showList: boolean;
    allowRedirect: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
