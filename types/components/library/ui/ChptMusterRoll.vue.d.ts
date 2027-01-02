import { type MusterDrill, type MusterMark, type MusterPerson, type MusterRejectKind, type MusterSummary } from '../shared/musterRoll';
type __VLS_Props = {
    /** 疏散紀錄（v-model），最後一筆未結束的即進行中 */
    modelValue?: MusterDrill[];
    /** 目前在場名單（門禁或簽到資料） */
    roster?: MusterPerson[];
    /** 集合點選項 */
    points?: string[];
    /** 目標完成分鐘數，超過時轉為警示 */
    targetMinutes?: number;
    operator?: string;
    /** 計時更新間隔 ms */
    tick?: number;
    historyCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 開始疏散點名（鎖定目前在場名單） */
declare function start(reason?: string): MusterDrill | null;
/** 以工號或姓名確認一人 */
declare function mark(q: string, status?: MusterMark['status']): MusterMark | null;
/** 復原一筆確認 */
declare function undo(id: string): boolean;
/** 結束點名 */
declare function end(): MusterSummary | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    start: typeof start;
    mark: typeof mark;
    undo: typeof undo;
    end: typeof end;
    summary: import("vue").ComputedRef<MusterSummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    undo: (person: MusterPerson, drill: MusterDrill) => any;
    mark: (person: MusterPerson, mark: MusterMark, drill: MusterDrill) => any;
    start: (drill: MusterDrill) => any;
    end: (drill: MusterDrill, summary: MusterSummary) => any;
    "update:modelValue": (drills: MusterDrill[]) => any;
    reject: (kind: MusterRejectKind) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onUndo?: ((person: MusterPerson, drill: MusterDrill) => any) | undefined;
    onMark?: ((person: MusterPerson, mark: MusterMark, drill: MusterDrill) => any) | undefined;
    onStart?: ((drill: MusterDrill) => any) | undefined;
    onEnd?: ((drill: MusterDrill, summary: MusterSummary) => any) | undefined;
    "onUpdate:modelValue"?: ((drills: MusterDrill[]) => any) | undefined;
    onReject?: ((kind: MusterRejectKind) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    points: string[];
    operator: string;
    modelValue: MusterDrill[];
    tick: number;
    targetMinutes: number;
    historyCount: number;
    roster: MusterPerson[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
