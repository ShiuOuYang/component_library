import { type ChemLimit, type ChemExposureRejectKind, type ChemResult, type ChemSample } from '../shared/chemExposure';
type __VLS_Props = {
    /** 採樣紀錄（v-model） */
    modelValue?: ChemSample[];
    /** 化學品與容許濃度 */
    chemicals: ChemLimit[];
    /** 各化學品有相加效應（顯示 Σ(TWA ÷ PEL)） */
    additive?: boolean;
    /** 時量平均的分母（分鐘） */
    averagingMinutes?: number;
    /** 一個班的分鐘數（單一化學品累計採樣上限） */
    shiftMinutes?: number;
    /** 行動基準（TWA ÷ PEL） */
    actionRatio?: number;
    operator?: string;
    title?: string;
    disabled?: boolean;
};
/** 新增採樣 */
declare function add(): ChemSample | null;
/** 刪除採樣 */
declare function remove(id: string): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    add: typeof add;
    remove: typeof remove;
    results: import("vue").ComputedRef<ChemResult[]>;
    mixture: import("vue").ComputedRef<number>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    add: (sample: ChemSample) => any;
    "update:modelValue": (samples: ChemSample[]) => any;
    remove: (sample: ChemSample) => any;
    reject: (kind: ChemExposureRejectKind) => any;
    exceed: (result: ChemResult) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onAdd?: ((sample: ChemSample) => any) | undefined;
    "onUpdate:modelValue"?: ((samples: ChemSample[]) => any) | undefined;
    onRemove?: ((sample: ChemSample) => any) | undefined;
    onReject?: ((kind: ChemExposureRejectKind) => any) | undefined;
    onExceed?: ((result: ChemResult) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: ChemSample[];
    additive: boolean;
    averagingMinutes: number;
    shiftMinutes: number;
    actionRatio: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
