import { type RigRecord, type RigRejectKind, type RigSling } from '../shared/riggingCheck';
type __VLS_Props = {
    /** 吊掛紀錄（v-model） */
    modelValue?: RigRecord[];
    /** 可用的吊索 */
    slings: RigSling[];
    /** 吊車額定荷重（kg）；不給時不檢查 */
    craneWll?: number;
    /** 三支以上吊索只算兩支受力 */
    conservative?: boolean;
    /** 記錄人 */
    operator?: string;
    /** 顯示最近幾筆 */
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 確認吊掛：檢查通過才記錄 */
declare function record(): RigRecord | null;
/** 清空輸入 */
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    reset: typeof reset;
    result: import("vue").ComputedRef<import("../core.js").RigResult>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    record: (record: RigRecord) => any;
    "update:modelValue": (records: RigRecord[]) => any;
    reject: (kind: RigRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onRecord?: ((record: RigRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: RigRecord[]) => any) | undefined;
    onReject?: ((kind: RigRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: RigRecord[];
    recentCount: number;
    craneWll: number;
    conservative: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
