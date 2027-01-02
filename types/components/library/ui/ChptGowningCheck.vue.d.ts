import { type GownPerson, type GownRecord, type GownRejectKind, type GownStep, type GownStepDone } from '../shared/gowningCheck';
type __VLS_Props = {
    /** 著裝紀錄（v-model） */
    modelValue: GownRecord[];
    /** 人員 */
    people: GownPerson[];
    /** 著裝步驟；不給時用預設的十個步驟 */
    steps?: GownStep[];
    /** 操作人 */
    operator?: string;
    /** 顯示最近幾筆 */
    recentCount?: number;
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 刷證開始著裝 */
declare function scan(code: string): GownPerson | null;
/** 點一個步驟：計時步驟第一次點開始計時，滿時間後再點完成 */
declare function tap(stepId: string): GownStepDone | GownRecord | null;
/** 中止這位人員的著裝 */
declare function cancel(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    tap: typeof tap;
    cancel: typeof cancel;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    step: (step: GownStepDone) => any;
    "update:modelValue": (records: GownRecord[]) => any;
    complete: (record: GownRecord) => any;
    reject: (kind: GownRejectKind, code: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onStep?: ((step: GownStepDone) => any) | undefined;
    "onUpdate:modelValue"?: ((records: GownRecord[]) => any) | undefined;
    onComplete?: ((record: GownRecord) => any) | undefined;
    onReject?: ((kind: GownRejectKind, code: string) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    steps: GownStep[];
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    recentCount: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
