import { type SmedRejectKind, type SmedStep, type SmedType } from '../shared/smed';
type __VLS_Props = {
    /** 換模步驟（v-model），依作業順序 */
    modelValue?: SmedStep[];
    /** 目標停機分鐘數（單分鐘換模為 10） */
    targetMinutes?: number;
    /** 分段計時更新間隔 ms */
    tick?: number;
    title?: string;
    disabled?: boolean;
};
/** 新增一個步驟 */
declare function add(input: {
    name: string;
    seconds: number;
    type?: SmedType;
    convertible?: boolean;
}): SmedStep | null;
/** 切換內部／外部作業 */
declare function setType(id: string, type: SmedType): boolean;
/** 標記內部作業可否改為外部作業 */
declare function setConvertible(id: string, on: boolean): boolean;
declare function remove(id: string): boolean;
declare function startLap(): void;
declare function lap(): SmedStep | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    add: typeof add;
    setType: typeof setType;
    setConvertible: typeof setConvertible;
    remove: typeof remove;
    startLap: typeof startLap;
    lap: typeof lap;
    summary: import("vue").ComputedRef<import("../core.js").SmedSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (steps: SmedStep[]) => any;
    reject: (kind: SmedRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((steps: SmedStep[]) => any) | undefined;
    onReject?: ((kind: SmedRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    modelValue: SmedStep[];
    tick: number;
    targetMinutes: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
