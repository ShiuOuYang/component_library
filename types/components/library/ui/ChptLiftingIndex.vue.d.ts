import { type LiftAssessment, type LiftRejectKind, type LiftResult, type LiftTask } from '../shared/liftingIndex';
type __VLS_Props = {
    /** 評估紀錄（v-model） */
    modelValue?: LiftAssessment[];
    /** 初始作業條件；重設時回到這組 */
    task?: Partial<LiftTask>;
    /** LI 超過 moderate 為需改善、超過 high 為高風險 */
    limits?: {
        moderate: number;
        high: number;
    };
    /** 評估人 */
    assessor?: string;
    /** 顯示最近幾筆評估 */
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 帶入一組作業條件（沒給的欄位維持原值） */
declare function setTask(task: Partial<LiftTask>): void;
/** 存成一筆評估；可帶入名稱 */
declare function record(taskName?: string): LiftAssessment | null;
/** 回到初始作業條件 */
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    setTask: typeof setTask;
    record: typeof record;
    reset: typeof reset;
    result: import("vue").ComputedRef<LiftResult | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    record: (entry: LiftAssessment) => any;
    "update:modelValue": (list: LiftAssessment[]) => any;
    reject: (kind: LiftRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onRecord?: ((entry: LiftAssessment) => any) | undefined;
    "onUpdate:modelValue"?: ((list: LiftAssessment[]) => any) | undefined;
    onReject?: ((kind: LiftRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    task: Partial<LiftTask>;
    modelValue: LiftAssessment[];
    recentCount: number;
    limits: {
        moderate: number;
        high: number;
    };
    assessor: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
