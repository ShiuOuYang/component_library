import { type WasteCategory, type WasteEntry, type WasteRejectKind, type WasteTotal } from '../shared/wasteLog';
type __VLS_Props = {
    /** 登錄紀錄（v-model） */
    modelValue: WasteEntry[];
    /** 廢棄物分類 */
    categories: WasteCategory[];
    /** 重量單位 */
    unit?: string;
    /** 秤的即時讀值；有值時顯示帶入按鈕 */
    reading?: number | null;
    /** 產出單位選項 */
    sources?: string[];
    /** 目前的產出單位（v-model:source） */
    source?: string;
    /** 聯單編號格式 */
    manifestPattern?: RegExp;
    /** 統計的月份 YYYY-MM；預設本月 */
    month?: string;
    /** 登錄人 */
    operator?: string;
    /** 最近紀錄顯示幾筆 */
    recentCount?: number;
    title?: string;
    listen?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 選分類 */
declare function select(code: string): WasteCategory | null;
/** 掃描：分類代碼選分類；選了有害廢棄物時其他條碼當作聯單編號 */
declare function scan(raw: string): void;
/** 登錄目前輸入的這一筆 */
declare function submit(): WasteEntry | null;
/** 取消目前的輸入 */
declare function cancel(): void;
/** 刪除一筆 */
declare function remove(id: string): WasteEntry | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    select: typeof select;
    scan: typeof scan;
    submit: typeof submit;
    cancel: typeof cancel;
    remove: typeof remove;
    totals: import("vue").ComputedRef<WasteTotal[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    add: (entry: WasteEntry) => any;
    "update:modelValue": (entries: WasteEntry[]) => any;
    remove: (entry: WasteEntry) => any;
    reject: (kind: WasteRejectKind, detail: string) => any;
    "update:source": (source: string) => any;
    "over-limit": (total: WasteTotal) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onAdd?: ((entry: WasteEntry) => any) | undefined;
    "onUpdate:modelValue"?: ((entries: WasteEntry[]) => any) | undefined;
    onRemove?: ((entry: WasteEntry) => any) | undefined;
    onReject?: ((kind: WasteRejectKind, detail: string) => any) | undefined;
    "onUpdate:source"?: ((source: string) => any) | undefined;
    "onOver-limit"?: ((total: WasteTotal) => any) | undefined;
}>, {
    disabled: boolean;
    source: string;
    title: string;
    month: string;
    unit: string;
    operator: string;
    reading: number | null;
    sound: boolean;
    listen: boolean;
    recentCount: number;
    sources: string[];
    manifestPattern: RegExp;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
