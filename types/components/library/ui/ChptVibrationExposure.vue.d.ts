import { type VibRecord, type VibRejectKind, type VibTool } from '../shared/vibrationExposure';
type __VLS_Props = {
    /** 暴露紀錄（v-model） */
    modelValue: VibRecord[];
    /** 振動工具與振動值 */
    tools: VibTool[];
    /** 人員（v-model:worker） */
    worker?: string;
    /** 行動值 A(8)（m/s²） */
    eav?: number;
    /** 限值 A(8)（m/s²） */
    elv?: number;
    /** 記錄人 */
    operator?: string;
    /** 顯示最近幾筆紀錄 */
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 設定某工具的扳機時間（分） */
declare function setMinutes(toolId: string, value: number | null): void;
/** 清掉所有扳機時間 */
declare function clear(): void;
/** 記錄這位人員今天的暴露 */
declare function record(): VibRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    setMinutes: typeof setMinutes;
    clear: typeof clear;
    record: typeof record;
    result: import("vue").ComputedRef<import("../core.js").VibResult>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    over: (record: VibRecord) => any;
    record: (record: VibRecord) => any;
    "update:modelValue": (records: VibRecord[]) => any;
    reject: (kind: VibRejectKind) => any;
    "update:worker": (worker: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onOver?: ((record: VibRecord) => any) | undefined;
    onRecord?: ((record: VibRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: VibRecord[]) => any) | undefined;
    onReject?: ((kind: VibRejectKind) => any) | undefined;
    "onUpdate:worker"?: ((worker: string) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    recentCount: number;
    worker: string;
    eav: number;
    elv: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
