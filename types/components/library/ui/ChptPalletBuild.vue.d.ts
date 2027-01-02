import { type PalletCarton, type PalletRejectKind, type PalletSummary } from '../shared/palletBuild';
type __VLS_Props = {
    /** 目前棧板上的箱子（v-model，依放上去的順序） */
    modelValue: PalletCarton[];
    /** 查箱子資料；找不到回傳 null */
    lookup: (code: string) => PalletCarton | null | Promise<PalletCarton | null>;
    /** 每層幾箱 */
    perLayer: number;
    /** 疊幾層 */
    layers: number;
    /** 同一板要同訂單 */
    sameOrder?: boolean;
    /** 同一板要同目的地 */
    sameDest?: boolean;
    /** 可以混料號 */
    mixedParts?: boolean;
    /** 總重上限（kg，含棧板重）；null 不檢查 */
    maxWeight?: number | null;
    /** 棧板本身重量（kg） */
    tare?: number;
    /** 未滿板也可以封板 */
    allowPartial?: boolean;
    /** 棧板號 */
    palletId?: string;
    /** 標題 */
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃一個箱號 */
declare function scan(raw: string): Promise<PalletCarton | null>;
/** 拿下一箱 */
declare function remove(carton: string): PalletCarton | null;
/** 封板；空板或不允許未滿封板時回傳 null */
declare function close(): {
    palletId: string;
    cartons: PalletCarton[];
    summary: PalletSummary;
} | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    remove: typeof remove;
    close: typeof close;
    summary: import("vue").ComputedRef<PalletSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: (result: {
        palletId: string;
        cartons: PalletCarton[];
        summary: PalletSummary;
    }) => any;
    add: (carton: PalletCarton) => any;
    "update:modelValue": (cartons: PalletCarton[]) => any;
    remove: (carton: PalletCarton) => any;
    reject: (kind: "notFound" | PalletRejectKind, code: string) => any;
    layer: (layer: number) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onClose?: ((result: {
        palletId: string;
        cartons: PalletCarton[];
        summary: PalletSummary;
    }) => any) | undefined;
    onAdd?: ((carton: PalletCarton) => any) | undefined;
    "onUpdate:modelValue"?: ((cartons: PalletCarton[]) => any) | undefined;
    onRemove?: ((carton: PalletCarton) => any) | undefined;
    onReject?: ((kind: "notFound" | PalletRejectKind, code: string) => any) | undefined;
    onLayer?: ((layer: number) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    sameOrder: boolean;
    sameDest: boolean;
    mixedParts: boolean;
    maxWeight: number | null;
    tare: number;
    allowPartial: boolean;
    palletId: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
