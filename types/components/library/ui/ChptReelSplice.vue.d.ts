import { type FeedPoint, type ReelLabel, type SpliceRecord, type SpliceRejectKind } from '../shared/reelSplice';
type __VLS_Props = {
    /** 接料紀錄（v-model） */
    modelValue: SpliceRecord[];
    /** 上料點 */
    points: FeedPoint[];
    /** 料捲標籤解析；回傳 null 為讀不到。預設格式 `料捲|料號|批號|數量` */
    parse?: (code: string) => ReelLabel | null;
    /** 標題 */
    title?: string;
    /** 作業員（記在紀錄裡） */
    operator?: string;
    /** 顯示接料紀錄 */
    showLog?: boolean;
    /** 紀錄最多顯示幾筆 */
    logLimit?: number;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 選上料點 */
declare function select(id: string): boolean;
declare function clear(): void;
/** 掃描：上料點代號 → 選取；料捲標籤 → 接到選取的上料點（沒選時找唯一用這個料號的上料點） */
declare function scan(raw: string): SpliceRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    select: typeof select;
    clear: typeof clear;
    selected: import("vue").WritableComputedRef<FeedPoint | null, FeedPoint | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (point: FeedPoint | null) => any;
    splice: (record: SpliceRecord, point: FeedPoint) => any;
    "update:modelValue": (records: SpliceRecord[]) => any;
    reject: (kind: "point" | SpliceRejectKind, code: string, point: FeedPoint | null) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onSelect?: ((point: FeedPoint | null) => any) | undefined;
    onSplice?: ((record: SpliceRecord, point: FeedPoint) => any) | undefined;
    "onUpdate:modelValue"?: ((records: SpliceRecord[]) => any) | undefined;
    onReject?: ((kind: "point" | SpliceRejectKind, code: string, point: FeedPoint | null) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    parse: (code: string) => ReelLabel | null;
    showLog: boolean;
    logLimit: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
