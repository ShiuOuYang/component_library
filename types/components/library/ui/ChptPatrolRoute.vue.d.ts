import { type PatrolCheckpoint, type PatrolHit, type PatrolRejectKind, type PatrolResult } from '../shared/patrolRoute';
type __VLS_Props = {
    /** 這一趟的打點紀錄（v-model） */
    modelValue: PatrolHit[];
    /** 路線上的檢查點（依順序） */
    points: PatrolCheckpoint[];
    /** 必須依順序掃描 */
    ordered?: boolean;
    /** 巡邏人 */
    operator?: string;
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃描檢查點標籤 */
declare function scan(raw: string): PatrolCheckpoint | null;
/** 記錄目前這一點：正常或異常（異常要有說明） */
declare function record(ok: boolean, note?: string): PatrolHit | null;
/** 取消目前這一點 */
declare function cancel(): void;
/** 撤銷最後一點 */
declare function undo(): PatrolHit | null;
/** 結束巡邏 */
declare function finish(): PatrolResult | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    record: typeof record;
    cancel: typeof cancel;
    undo: typeof undo;
    finish: typeof finish;
    progress: import("vue").ComputedRef<import("../core.js").PatrolProgress>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    undo: (hit: PatrolHit) => any;
    "update:modelValue": (hits: PatrolHit[]) => any;
    complete: (hits: PatrolHit[]) => any;
    reject: (kind: PatrolRejectKind, code: string) => any;
    finish: (result: PatrolResult) => any;
    hit: (hit: PatrolHit) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onUndo?: ((hit: PatrolHit) => any) | undefined;
    "onUpdate:modelValue"?: ((hits: PatrolHit[]) => any) | undefined;
    onComplete?: ((hits: PatrolHit[]) => any) | undefined;
    onReject?: ((kind: PatrolRejectKind, code: string) => any) | undefined;
    onFinish?: ((result: PatrolResult) => any) | undefined;
    onHit?: ((hit: PatrolHit) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    sound: boolean;
    ordered: boolean;
    listen: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
