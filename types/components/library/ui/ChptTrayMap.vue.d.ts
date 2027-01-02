import { type TrayMarks, type TrayOrder, type TrayRowLabels, type TrayStatus } from '../shared/trayMap';
type __VLS_Props = {
    /** 位置代號 → 狀態值 */
    modelValue?: TrayMarks;
    rows: number;
    cols: number;
    /** 可用的狀態；沒給時為良品 / 不良 / 跳過 */
    statuses?: TrayStatus[] | null;
    /** 列代號用字母（A1）或數字（R1C1） */
    rowLabels?: TrayRowLabels;
    /** 沒有穴位的位置 */
    missing?: string[];
    /** 「下一個空位」的順序 */
    order?: TrayOrder;
    /** 標出下一個空位 */
    showNext?: boolean;
    /** 格子邊長（px） */
    cellSize?: number;
    showSummary?: boolean;
    readonly?: boolean;
    disabled?: boolean;
};
/** 標記一個位置；value 為空字串清掉 */
declare function mark(id: string, value?: string): boolean;
/** 標記下一個空位（例如掃描一個放一個）；滿了回傳 null */
declare function markNext(value?: string): string | null;
/** 全部標成同一個狀態（空字串為全部清掉） */
declare function fill(value: string): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    mark: typeof mark;
    markNext: typeof markNext;
    fill: typeof fill;
    clear: () => void;
    brush: import("vue").Ref<string, string>;
    next: import("vue").ComputedRef<string | null>;
    summary: import("vue").ComputedRef<import("../core.js").TraySummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    mark: (position: string, value: string, previous: string) => any;
    full: (marks: TrayMarks) => any;
    "update:modelValue": (marks: TrayMarks) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onMark?: ((position: string, value: string, previous: string) => any) | undefined;
    onFull?: ((marks: TrayMarks) => any) | undefined;
    "onUpdate:modelValue"?: ((marks: TrayMarks) => any) | undefined;
}>, {
    disabled: boolean;
    order: TrayOrder;
    modelValue: TrayMarks;
    readonly: boolean;
    missing: string[];
    showNext: boolean;
    showSummary: boolean;
    statuses: TrayStatus[] | null;
    rowLabels: TrayRowLabels;
    cellSize: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
