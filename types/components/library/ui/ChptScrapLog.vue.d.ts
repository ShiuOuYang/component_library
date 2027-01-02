import { type ScrapEntry, type ScrapPart, type ScrapReason, type ScrapRejectKind } from '../shared/scrapLog';
type __VLS_Props = {
    /** 報廢紀錄（v-model） */
    modelValue: ScrapEntry[];
    /** 料號與單位成本 */
    parts: ScrapPart[];
    /** 報廢原因 */
    reasons: ScrapReason[];
    /** 站別選項 */
    stations?: string[];
    /** 目前站別（v-model:station） */
    station?: string;
    /** 金額達這個數字要主管核准（0 表示不用） */
    approvalThreshold?: number;
    /** 可以核准的工號；空陣列表示任何工號都可以 */
    approvers?: string[];
    /** 金額前綴，例如 NT$ */
    currency?: string;
    /** 登錄人 */
    operator?: string;
    /** 清單顯示最近幾筆 */
    recentCount?: number;
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃料號開始登錄 */
declare function scan(raw: string): ScrapPart | null;
/** 送出；可由程式帶入數量、原因、核准人、備註 */
declare function submit(values?: {
    qty?: number;
    reason?: string;
    approver?: string;
    remark?: string;
}): ScrapEntry | null;
/** 取消目前這筆 */
declare function cancel(): void;
/** 撤銷最後一筆 */
declare function undo(): ScrapEntry | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    submit: typeof submit;
    cancel: typeof cancel;
    undo: typeof undo;
    totals: import("vue").ComputedRef<import("../core.js").ScrapTotals>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    undo: (entry: ScrapEntry) => any;
    "update:modelValue": (entries: ScrapEntry[]) => any;
    reject: (kind: ScrapRejectKind, code: string) => any;
    "update:station": (station: string) => any;
    scrap: (entry: ScrapEntry) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onUndo?: ((entry: ScrapEntry) => any) | undefined;
    "onUpdate:modelValue"?: ((entries: ScrapEntry[]) => any) | undefined;
    onReject?: ((kind: ScrapRejectKind, code: string) => any) | undefined;
    "onUpdate:station"?: ((station: string) => any) | undefined;
    onScrap?: ((entry: ScrapEntry) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    recentCount: number;
    currency: string;
    stations: string[];
    station: string;
    approvalThreshold: number;
    approvers: string[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
