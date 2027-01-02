import { type SoCategory, type SoRecord, type SoRejectKind } from '../shared/safetyObservation';
type __VLS_Props = {
    /** 觀察卡紀錄（v-model） */
    modelValue?: SoRecord[];
    /** 區域選項 */
    areas: string[];
    /** 行為類別；不給時用預設五類 */
    categories?: SoCategory[];
    /** 只彙總這個時間之後的觀察卡；不給時彙總全部 */
    since?: number;
    /** 觀察人 */
    observer?: string;
    /** 顯示最近幾筆 */
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 送出觀察卡 */
declare function submit(): SoRecord | null;
/** 清空表單（保留區域） */
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    submit: typeof submit;
    reset: typeof reset;
    summary: import("vue").ComputedRef<import("../core.js").SoSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    submit: (record: SoRecord) => any;
    "update:modelValue": (records: SoRecord[]) => any;
    reject: (kind: SoRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSubmit?: ((record: SoRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: SoRecord[]) => any) | undefined;
    onReject?: ((kind: SoRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    modelValue: SoRecord[];
    categories: SoCategory[];
    since: number;
    recentCount: number;
    observer: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
