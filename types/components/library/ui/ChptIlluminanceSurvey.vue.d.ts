import { type IlRejectKind, type IlStandard, type IlSurvey } from '../shared/illuminanceSurvey';
type __VLS_Props = {
    /** 量測紀錄（v-model） */
    modelValue?: IlSurvey[];
    /** 區域選項；不給時改為自由輸入 */
    areas?: string[];
    /** 作業類別與要求；不給時用預設五類 */
    standards?: IlStandard[];
    /** 預設網格（每邊點數） */
    grid?: 2 | 3 | 4;
    /** 記錄人 */
    operator?: string;
    /** 顯示最近幾筆 */
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 設定某一點的照度（索引由左上往右、往下） */
declare function setValue(index: number, lux: number | null): void;
/** 記錄量測 */
declare function record(): IlSurvey | null;
/** 清空量測值（保留區域與類別） */
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    setValue: typeof setValue;
    record: typeof record;
    reset: typeof reset;
    result: import("vue").ComputedRef<import("../core.js").IlResult>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    fail: (survey: IlSurvey) => any;
    record: (survey: IlSurvey) => any;
    "update:modelValue": (surveys: IlSurvey[]) => any;
    reject: (kind: IlRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onFail?: ((survey: IlSurvey) => any) | undefined;
    onRecord?: ((survey: IlSurvey) => any) | undefined;
    "onUpdate:modelValue"?: ((surveys: IlSurvey[]) => any) | undefined;
    onReject?: ((kind: IlRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    grid: 2 | 3 | 4;
    modelValue: IlSurvey[];
    recentCount: number;
    areas: string[];
    standards: IlStandard[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
