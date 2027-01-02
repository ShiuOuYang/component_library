import { type EwRecord, type EwRejectKind, type EwStation } from '../shared/eyewashCheck';
type __VLS_Props = {
    /** 檢查紀錄（v-model） */
    modelValue?: EwRecord[];
    /** 洗眼器／沖淋站 */
    stations: EwStation[];
    /** 檢查週期（天） */
    intervalDays?: number;
    operator?: string;
    /** 每站顯示最近幾筆 */
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 選擇要檢查的站 */
declare function pick(id: string): void;
/** 記錄檢查結果 */
declare function record(): EwRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    pick: typeof pick;
    record: typeof record;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    overdue: (station: EwStation) => any;
    fail: (record: EwRecord) => any;
    record: (record: EwRecord) => any;
    "update:modelValue": (records: EwRecord[]) => any;
    reject: (kind: EwRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onOverdue?: ((station: EwStation) => any) | undefined;
    onFail?: ((record: EwRecord) => any) | undefined;
    onRecord?: ((record: EwRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: EwRecord[]) => any) | undefined;
    onReject?: ((kind: EwRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: EwRecord[];
    recentCount: number;
    intervalDays: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
