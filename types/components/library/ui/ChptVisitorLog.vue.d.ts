import { type VisitorForm, type VisitorRejectKind, type VisitorVisit } from '../shared/visitorLog';
type __VLS_Props = {
    /** 訪客紀錄（v-model） */
    modelValue: VisitorVisit[];
    /** 安全須知（每行一條）；顯示在確認勾選上方 */
    briefing?: string[];
    /** 入廠前必須勾選已確認安全須知 */
    requireBriefing?: boolean;
    /** 停留超過幾分鐘標為逾時（0 不標） */
    maxStay?: number;
    title?: string;
    listen?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
declare function clear(): void;
/** 入廠登記 */
declare function checkIn(input: VisitorForm): VisitorVisit | null;
/** 離廠（依訪客證號） */
declare function checkOut(badge: string): VisitorVisit | null;
/** 掃描訪客證：在廠的就離廠，否則填進證號欄位 */
declare function scan(raw: string): VisitorVisit | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    checkIn: typeof checkIn;
    checkOut: typeof checkOut;
    scan: typeof scan;
    clear: typeof clear;
    summary: import("vue").ComputedRef<import("../core.js").VisitorSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (visits: VisitorVisit[]) => any;
    reject: (kind: VisitorRejectKind, detail: string) => any;
    "check-in": (visit: VisitorVisit) => any;
    "check-out": (visit: VisitorVisit) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((visits: VisitorVisit[]) => any) | undefined;
    onReject?: ((kind: VisitorRejectKind, detail: string) => any) | undefined;
    "onCheck-in"?: ((visit: VisitorVisit) => any) | undefined;
    "onCheck-out"?: ((visit: VisitorVisit) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    sound: boolean;
    listen: boolean;
    briefing: string[];
    requireBriefing: boolean;
    maxStay: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
