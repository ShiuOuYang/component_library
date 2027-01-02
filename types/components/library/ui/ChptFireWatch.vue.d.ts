import { type FwRejectKind, type FwWatch } from '../shared/fireWatch';
type __VLS_Props = {
    /** 監視紀錄（v-model） */
    modelValue?: FwWatch[];
    /** 監視分鐘數 */
    duration?: number;
    /** 巡查間隔分鐘數 */
    interval?: number;
    /** 每個間隔結束後的寬限分鐘數 */
    grace?: number;
    /** 操作人 */
    operator?: string;
    /** 顯示最近幾筆已結案 */
    recentCount?: number;
    title?: string;
    disabled?: boolean;
};
/** 開始監視（動火剛結束） */
declare function start(input?: {
    location: string;
    watcher: string;
    permit?: string;
}): FwWatch | null;
/** 巡查正常 */
declare function check(id: string): FwWatch | null;
/** 重新計時（漏巡查或異常處理後） */
declare function restart(id: string): FwWatch | null;
/** 回報異常（冒煙、悶燒等） */
declare function raiseAlarm(id: string, note: string): FwWatch | null;
/** 異常處理完畢，重新計時 */
declare function resolveAlarm(id: string): FwWatch | null;
/** 結案 */
declare function close(id: string): FwWatch | null;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    start: typeof start;
    check: typeof check;
    restart: typeof restart;
    raiseAlarm: typeof raiseAlarm;
    resolveAlarm: typeof resolveAlarm;
    close: typeof close;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    close: (watch: FwWatch) => any;
    overdue: (watch: FwWatch) => any;
    alarm: (watch: FwWatch) => any;
    start: (watch: FwWatch) => any;
    "update:modelValue": (watches: FwWatch[]) => any;
    reject: (kind: FwRejectKind) => any;
    check: (watch: FwWatch) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onClose?: ((watch: FwWatch) => any) | undefined;
    onOverdue?: ((watch: FwWatch) => any) | undefined;
    onAlarm?: ((watch: FwWatch) => any) | undefined;
    onStart?: ((watch: FwWatch) => any) | undefined;
    "onUpdate:modelValue"?: ((watches: FwWatch[]) => any) | undefined;
    onReject?: ((kind: FwRejectKind) => any) | undefined;
    onCheck?: ((watch: FwWatch) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    operator: string;
    modelValue: FwWatch[];
    interval: number;
    duration: number;
    recentCount: number;
    grace: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
