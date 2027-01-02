import { type InsulationEquipment, type InsulationReadings, type InsulationRecord, type InsulationRejectKind } from '../shared/insulation';
type __VLS_Props = {
    /** 設備清單 */
    equipment: InsulationEquipment[];
    /** 量測紀錄（v-model） */
    modelValue?: InsulationRecord[];
    /** 極化指數下限 */
    piMin?: number;
    /** 與上次相比下降超過幾 % 需注意 */
    dropLimit?: number;
    operator?: string;
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
type Key = keyof InsulationReadings;
declare function select(id: string): void;
/** 記錄量測 */
declare function record(): InsulationRecord | null;
/** 直接設定讀值（測試或與絕緣電阻計串接用） */
declare function setReadings(r: Partial<Record<Key, number | null>> & {
    voltage?: number | null;
}): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    record: typeof record;
    select: typeof select;
    setReadings: typeof setReadings;
    evaluation: import("vue").ComputedRef<import("../core.js").InsulationEvaluation | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (record: InsulationRecord) => any;
    record: (record: InsulationRecord) => any;
    "update:modelValue": (records: InsulationRecord[]) => any;
    reject: (kind: InsulationRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((record: InsulationRecord) => any) | undefined;
    onRecord?: ((record: InsulationRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: InsulationRecord[]) => any) | undefined;
    onReject?: ((kind: InsulationRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: InsulationRecord[];
    recentCount: number;
    piMin: number;
    dropLimit: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
