import { type Consumable, type IssueRecord, type IssueRejectKind } from '../shared/consumableIssue';
type __VLS_Props = {
    /** 領用紀錄（v-model） */
    modelValue: IssueRecord[];
    /** 可領用的耗材 */
    items: Consumable[];
    /** 領用人；空字串時不能領 */
    person?: string;
    /** 配額期間的開始（epoch 毫秒）；null 為當天 0 點 */
    periodStart?: number | null;
    /** 標題 */
    title?: string;
    /** 最近領用顯示幾筆 */
    recentMax?: number;
    listen?: boolean;
    manual?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
/** 領用一件；要以舊換新的耗材先進入等待繳回 */
declare function issue(code: string): IssueRecord | null;
/** 確認已繳回舊品 */
declare function confirmReturn(): IssueRecord | null;
/** 掃一個條碼 */
declare function scan(raw: string): IssueRecord | null;
/** 取消等待繳回 */
declare function cancel(): void;
/** 撤銷這位領用人在期間內的最後一筆 */
declare function undo(): IssueRecord | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    scan: typeof scan;
    issue: typeof issue;
    confirmReturn: typeof confirmReturn;
    cancel: typeof cancel;
    undo: typeof undo;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    undo: (record: IssueRecord) => any;
    "update:modelValue": (records: IssueRecord[]) => any;
    reject: (kind: IssueRejectKind, code: string) => any;
    issue: (record: IssueRecord, item: Consumable) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onUndo?: ((record: IssueRecord) => any) | undefined;
    "onUpdate:modelValue"?: ((records: IssueRecord[]) => any) | undefined;
    onReject?: ((kind: IssueRejectKind, code: string) => any) | undefined;
    onIssue?: ((record: IssueRecord, item: Consumable) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    manual: boolean;
    recentMax: number;
    sound: boolean;
    listen: boolean;
    person: string;
    periodStart: number | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
