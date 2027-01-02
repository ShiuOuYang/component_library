import type { ChemClass } from '../shared/chemStorage';
import { type SpillRecord, type SpillRejectKind, type SpillStepKey } from '../shared/spillResponse';
export interface SpillChemical {
    id: string;
    name: string;
    classes: ChemClass[];
}
type __VLS_Props = {
    /** 可選的化學品 */
    chemicals?: SpillChemical[];
    /** 目前的應變紀錄（v-model），未開始為 null */
    modelValue?: SpillRecord | null;
    /** 已完成的應變紀錄（v-model:history） */
    history?: SpillRecord[];
    /** 各類別自行處理上限（公升） */
    limits?: Record<ChemClass, number>;
    /** 應變人員，寫入紀錄 by */
    operator?: string;
    /** 經過時間更新間隔 ms */
    tick?: number;
    title?: string;
    disabled?: boolean;
};
/** 開始應變（使用表單或傳入的化學品與洩漏量） */
declare function start(input?: {
    chemical: string;
    volume: number;
    indoor?: boolean;
}): SpillRecord | null;
/** 完成一個步驟，必須依序 */
declare function check(key: SpillStepKey): boolean;
/** 清除目前紀錄，回到評估表單 */
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    start: typeof start;
    check: typeof check;
    reset: typeof reset;
    plan: import("vue").ComputedRef<import("../core.js").SpillPlan | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    start: (record: SpillRecord) => any;
    "update:modelValue": (record: SpillRecord | null) => any;
    complete: (record: SpillRecord) => any;
    reject: (kind: SpillRejectKind) => any;
    "update:history": (records: SpillRecord[]) => any;
    escalate: (record: SpillRecord) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onStart?: ((record: SpillRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((record: SpillRecord | null) => any) | undefined;
    onComplete?: ((record: SpillRecord) => any) | undefined;
    onReject?: ((kind: SpillRejectKind) => any) | undefined;
    "onUpdate:history"?: ((records: SpillRecord[]) => any) | undefined;
    onEscalate?: ((record: SpillRecord) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    history: SpillRecord[];
    modelValue: SpillRecord | null;
    tick: number;
    chemicals: SpillChemical[];
    limits: Record<ChemClass, number>;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
