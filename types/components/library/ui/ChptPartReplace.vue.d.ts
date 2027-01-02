import { type PartPosition, type PartRejectKind, type PartReplacement } from '../shared/partReplace';
type __VLS_Props = {
    /** 換件紀錄（v-model） */
    modelValue: PartReplacement[];
    /** 可以換的位置 */
    positions: PartPosition[];
    /** 維修原因；有給時換件前要選一個 */
    reasons?: string[];
    /** 產品序號規則（* 為萬用字元）；沒給不檢查 */
    serialPattern?: string;
    /** 舊零件和紀錄不一致時擋下；false 只提醒 */
    strictOld?: boolean;
    /** 標題 */
    title?: string;
    /** 維修人員（記在紀錄裡） */
    operator?: string;
    /** 顯示這台產品的換件紀錄 */
    showHistory?: boolean;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
type Step = 'serial' | 'position' | 'old' | 'new' | 'reason' | 'done';
/** 選位置 */
declare function choose(id: string): boolean;
/** 選維修原因並記錄 */
declare function pickReason(reason: string): PartReplacement | null;
/** 掃描：依目前步驟當作產品序號、位置代號、舊零件或新零件 */
declare function scan(raw: string): void;
/** 回上一步 */
declare function back(): void;
/** 同一台換下一個位置 */
declare function again(): void;
/** 下一台 */
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    choose: typeof choose;
    pickReason: typeof pickReason;
    back: typeof back;
    again: typeof again;
    reset: typeof reset;
    step: import("vue").Ref<Step, Step>;
    serial: import("vue").Ref<string, string>;
    position: import("vue").WritableComputedRef<PartPosition | null, PartPosition | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    replace: (record: PartReplacement) => any;
    "update:modelValue": (history: PartReplacement[]) => any;
    reject: (kind: "position" | "serial" | PartRejectKind, code: string, position: PartPosition | null) => any;
    serial: (serial: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onReplace?: ((record: PartReplacement) => any) | undefined;
    "onUpdate:modelValue"?: ((history: PartReplacement[]) => any) | undefined;
    onReject?: ((kind: "position" | "serial" | PartRejectKind, code: string, position: PartPosition | null) => any) | undefined;
    onSerial?: ((serial: string) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    reasons: string[];
    serialPattern: string;
    showHistory: boolean;
    strictOld: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
