import { type ColdEntry, type ColdRejectKind } from '../shared/coldStress';
type __VLS_Props = {
    /** 進出紀錄（v-model） */
    modelValue?: ColdEntry[];
    /** 氣溫 °C（v-model:temperature） */
    temperature?: number;
    /** 風速 km/h（v-model:wind），含風扇、車輛移動造成的氣流 */
    wind?: number;
    /** 出冷區後的暖身分鐘數 */
    warmupMinutes?: number;
    /** 記錄人 */
    operator?: string;
    /** 顯示最近幾筆 */
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 進入冷區；不給人員時用輸入框 */
declare function enter(person?: string): ColdEntry | null;
/** 離開冷區 */
declare function exit(person: string): ColdEntry | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    enter: typeof enter;
    exit: typeof exit;
    schedule: import("vue").ComputedRef<import("../core.js").ColdSchedule>;
    windChill: import("vue").ComputedRef<number>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    overdue: (entry: ColdEntry) => any;
    enter: (entry: ColdEntry) => any;
    "update:modelValue": (entries: ColdEntry[]) => any;
    reject: (kind: ColdRejectKind, person: string) => any;
    exit: (entry: ColdEntry) => any;
    "update:temperature": (temp: number) => any;
    "update:wind": (wind: number) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onOverdue?: ((entry: ColdEntry) => any) | undefined;
    onEnter?: ((entry: ColdEntry) => any) | undefined;
    "onUpdate:modelValue"?: ((entries: ColdEntry[]) => any) | undefined;
    onReject?: ((kind: ColdRejectKind, person: string) => any) | undefined;
    onExit?: ((entry: ColdEntry) => any) | undefined;
    "onUpdate:temperature"?: ((temp: number) => any) | undefined;
    "onUpdate:wind"?: ((wind: number) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: ColdEntry[];
    temperature: number;
    recentCount: number;
    wind: number;
    warmupMinutes: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
