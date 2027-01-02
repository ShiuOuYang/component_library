import { type DimCarrier, type DimFlag, type DimPackage, type DimRejectKind, type DimSize } from '../shared/dimWeight';
type __VLS_Props = {
    /** 量過的箱子（v-model） */
    modelValue: DimPackage[];
    /** 承運商 */
    carriers: DimCarrier[];
    /** 目前的承運商（v-model:carrier），沒給時用第一個 */
    carrier?: string;
    /** 磅秤讀數（kg） */
    reading?: number | null;
    /** 量測器讀數（cm） */
    measured?: DimSize | null;
    /** 量測人 */
    operator?: string;
    /** 清單顯示最近幾筆 */
    recentCount?: number;
    title?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 掃箱號開始量測 */
declare function scan(raw: string): string | null;
/** 帶入量測器讀數 */
declare function useMeasured(): void;
/** 記錄目前這一箱；可由程式帶入尺寸與重量 */
declare function record(dims?: DimSize, weight?: number): DimPackage | null;
/** 取消目前這一箱 */
declare function cancel(): void;
/** 撤銷最後一箱 */
declare function undo(): DimPackage | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    record: typeof record;
    cancel: typeof cancel;
    undo: typeof undo;
    useMeasured: typeof useMeasured;
    summary: import("vue").ComputedRef<import("../core.js").DimSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    undo: (pkg: DimPackage) => any;
    "update:modelValue": (packages: DimPackage[]) => any;
    measure: (pkg: DimPackage) => any;
    reject: (kind: DimRejectKind, code: string) => any;
    "update:carrier": (carrier: string) => any;
    oversize: (pkg: DimPackage, flags: DimFlag[]) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onUndo?: ((pkg: DimPackage) => any) | undefined;
    "onUpdate:modelValue"?: ((packages: DimPackage[]) => any) | undefined;
    onMeasure?: ((pkg: DimPackage) => any) | undefined;
    onReject?: ((kind: DimRejectKind, code: string) => any) | undefined;
    "onUpdate:carrier"?: ((carrier: string) => any) | undefined;
    onOversize?: ((pkg: DimPackage, flags: DimFlag[]) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    reading: number | null;
    sound: boolean;
    listen: boolean;
    recentCount: number;
    measured: DimSize | null;
    carrier: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
