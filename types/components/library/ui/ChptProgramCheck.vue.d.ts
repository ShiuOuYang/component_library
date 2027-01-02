import { type LoadedProgram, type ProgramCheckRecord, type ProgramRequirement } from '../shared/programCheck';
type __VLS_Props = {
    /** 確認紀錄（v-model） */
    modelValue: ProgramCheckRecord[];
    /** 每台機台要求的程式與版本 */
    requirements: ProgramRequirement[];
    /** 程式條碼解析；回傳 null 為讀不到。預設 `程式@版本` */
    parse?: (code: string) => LoadedProgram | null;
    /** 標題 */
    title?: string;
    /** 作業員（記在紀錄裡） */
    operator?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 選機台 */
declare function select(machine: string): boolean;
declare function clear(): void;
/** 掃描：機台代號 → 選取；其他 → 選取機台載入的程式 */
declare function scan(raw: string): ProgramCheckRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    select: typeof select;
    clear: typeof clear;
    selected: import("vue").WritableComputedRef<ProgramRequirement | null, ProgramRequirement | null>;
    ready: import("vue").ComputedRef<boolean>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (record: ProgramCheckRecord, requirement: ProgramRequirement) => any;
    unknown: (code: string) => any;
    ready: () => any;
    "update:modelValue": (records: ProgramCheckRecord[]) => any;
    check: (record: ProgramCheckRecord, requirement: ProgramRequirement) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((record: ProgramCheckRecord, requirement: ProgramRequirement) => any) | undefined;
    onUnknown?: ((code: string) => any) | undefined;
    onReady?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((records: ProgramCheckRecord[]) => any) | undefined;
    onCheck?: ((record: ProgramCheckRecord, requirement: ProgramRequirement) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    parse: (code: string) => LoadedProgram | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
