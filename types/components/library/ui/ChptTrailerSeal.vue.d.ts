import { type SealRecord, type SealRejectKind } from '../shared/trailerSeal';
type Mode = 'seal' | 'verify';
type __VLS_Props = {
    /** 出貨封條紀錄（v-model） */
    modelValue?: SealRecord[];
    /** 上封或核對（v-model:mode） */
    mode?: Mode;
    operator?: string;
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
declare function setMode(m: Mode): void;
/** 加入一個封條號碼（上封或核對中的清單） */
declare function addSeal(raw: string): string | null;
declare function removeSeal(s: string): void;
/** 完成上封，建立出貨紀錄 */
declare function finishSeal(): SealRecord | null;
/** 到貨核對目前選擇的出貨單 */
declare function verify(): SealRecord | null;
declare function select(id: string): void;
declare function setTrailer(v: string): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    addSeal: typeof addSeal;
    removeSeal: typeof removeSeal;
    finishSeal: typeof finishSeal;
    verify: typeof verify;
    select: typeof select;
    setTrailer: typeof setTrailer;
    setMode: typeof setMode;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (records: SealRecord[]) => any;
    reject: (kind: SealRejectKind) => any;
    "update:mode": (mode: Mode) => any;
    exception: (record: SealRecord) => any;
    seal: (record: SealRecord) => any;
    verify: (record: SealRecord) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((records: SealRecord[]) => any) | undefined;
    onReject?: ((kind: SealRejectKind) => any) | undefined;
    "onUpdate:mode"?: ((mode: Mode) => any) | undefined;
    onException?: ((record: SealRecord) => any) | undefined;
    onSeal?: ((record: SealRecord) => any) | undefined;
    onVerify?: ((record: SealRecord) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    mode: Mode;
    modelValue: SealRecord[];
    recentCount: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
