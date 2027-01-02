import { type LotMergeRejectKind, type MergedLot, type MergeLot } from '../shared/lotMerge';
type __VLS_Props = {
    /** 要合併的批（v-model） */
    modelValue: MergeLot[];
    /** 查批號資料；找不到回傳 null */
    lookup: (code: string) => MergeLot | null | Promise<MergeLot | null>;
    /** 指定料號；沒給時以第一批為準 */
    part?: string;
    /** 日期最多相差幾天；null 不檢查 */
    maxSpanDays?: number | null;
    /** 合併後總量上限；null 不檢查 */
    maxQty?: number | null;
    /** 最多幾批；null 不限 */
    maxLots?: number | null;
    /** 至少幾批才能合併 */
    minLots?: number;
    /** 新批號 */
    mergeId?: (lots: MergeLot[]) => string;
    /** 數量單位 */
    unit?: string;
    /** 標題 */
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃一個批號 */
declare function scan(raw: string): Promise<MergeLot | null>;
/** 移除一批 */
declare function remove(lotId: string): MergeLot | null;
/** 清空 */
declare function clear(): void;
/** 確認合併；批數不足回傳 null */
declare function merge(): MergedLot | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    remove: typeof remove;
    clear: typeof clear;
    merge: typeof merge;
    merged: import("vue").ComputedRef<MergedLot>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    add: (lot: MergeLot) => any;
    "update:modelValue": (lots: MergeLot[]) => any;
    merge: (result: MergedLot) => any;
    remove: (lot: MergeLot) => any;
    reject: (kind: "notFound" | LotMergeRejectKind, code: string) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onAdd?: ((lot: MergeLot) => any) | undefined;
    "onUpdate:modelValue"?: ((lots: MergeLot[]) => any) | undefined;
    onMerge?: ((result: MergedLot) => any) | undefined;
    onRemove?: ((lot: MergeLot) => any) | undefined;
    onReject?: ((kind: "notFound" | LotMergeRejectKind, code: string) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    unit: string;
    manual: boolean;
    part: string;
    sound: boolean;
    listen: boolean;
    maxSpanDays: number | null;
    maxQty: number | null;
    maxLots: number | null;
    minLots: number;
    mergeId: (lots: MergeLot[]) => string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
