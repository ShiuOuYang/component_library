import { type ClearanceArea, type ClearanceConfirm, type ClearanceEntry, type ClearanceFinding } from '../shared/lineClearance';
type __VLS_Props = {
    /** 清線紀錄（v-model） */
    modelValue: ClearanceEntry[];
    /** 要檢查的區域 */
    areas: ClearanceArea[];
    /** 掃到的條碼屬於新工單（不是殘留）時回傳 true */
    belongs?: (code: string) => boolean;
    /** 標題，例如「WO-1203 → WO-1204」 */
    title?: string;
    /** 記錄的人 */
    operator?: string;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 選擇正在檢查的區域（掃到的殘留記在這一區）；null 為不指定 */
declare function selectArea(id: string | null): void;
/** 掃到殘留物 */
declare function scan(raw: string): ClearanceFinding | null;
/** 確認一區清空；有未移除的殘留時回傳 null */
declare function confirm(area: string): ClearanceConfirm | null;
/** 標記殘留已移除 */
declare function remove(id: string): ClearanceFinding | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    confirm: typeof confirm;
    remove: typeof remove;
    selectArea: typeof selectArea;
    summary: import("vue").ComputedRef<import("../core.js").ClearanceSummary>;
    states: import("vue").ComputedRef<import("../core.js").ClearanceAreaState[]>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    removed: (entry: ClearanceFinding) => any;
    confirm: (entry: ClearanceConfirm) => any;
    cleared: () => any;
    "update:modelValue": (entries: ClearanceEntry[]) => any;
    found: (entry: ClearanceFinding) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onRemoved?: ((entry: ClearanceFinding) => any) | undefined;
    onConfirm?: ((entry: ClearanceConfirm) => any) | undefined;
    onCleared?: (() => any) | undefined;
    "onUpdate:modelValue"?: ((entries: ClearanceEntry[]) => any) | undefined;
    onFound?: ((entry: ClearanceFinding) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    manual: boolean;
    sound: boolean;
    listen: boolean;
    belongs: (code: string) => boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
