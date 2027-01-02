import { type KitItem, type KitRejectKind, type KitScan, type KitUnit } from '../shared/kitCheck';
type __VLS_Props = {
    /** 已齊套的台（v-model） */
    modelValue: KitUnit[];
    /** 這個機種的配件清單 */
    items: KitItem[];
    /** 每台先掃主機序號 */
    requireSerial?: boolean;
    /** 主機序號規則（* 為萬用字元） */
    serialPattern?: string;
    /** 目標台數（顯示用） */
    target?: number | null;
    /** 標題，例如機種 */
    title?: string;
    /** 統計起點（epoch ms） */
    since?: number | null;
    /** 記錄的人 */
    operator?: string;
    /** 顯示最近齊套的台 */
    showRecent?: boolean;
    recentMax?: number;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃描：requireSerial 時先當主機序號，之後是配件。回傳這次的配件紀錄（序號或被擋下為 null） */
declare function scan(raw: string): KitScan | null;
/** 放棄這一台，重新開始 */
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    reset: typeof reset;
    serial: import("vue").Ref<string, string>;
    scans: import("vue").ShallowRef<KitScan[], KitScan[]>;
    progress: import("vue").ComputedRef<import("../core.js").KitItemProgress[]>;
    phase: import("vue").ComputedRef<"items" | "serial">;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    item: (scan: KitScan, item: KitItem) => any;
    "update:modelValue": (units: KitUnit[]) => any;
    complete: (unit: KitUnit) => any;
    reject: (kind: "serial" | KitRejectKind, code: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onItem?: ((scan: KitScan, item: KitItem) => any) | undefined;
    "onUpdate:modelValue"?: ((units: KitUnit[]) => any) | undefined;
    onComplete?: ((unit: KitUnit) => any) | undefined;
    onReject?: ((kind: "serial" | KitRejectKind, code: string) => any) | undefined;
}>, {
    disabled: boolean;
    target: number | null;
    title: string;
    operator: string;
    manual: boolean;
    recentMax: number;
    sound: boolean;
    since: number | null;
    listen: boolean;
    requireSerial: boolean;
    serialPattern: string;
    showRecent: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
