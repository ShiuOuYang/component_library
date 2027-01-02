import { type EnvLevel, type EnvSensor } from '../shared/envMonitor';
type __VLS_Props = {
    /** 感測點 */
    sensors: EnvSensor[];
    /** 多久沒更新視為斷線（毫秒）；0 不判斷 */
    staleAfter?: number;
    /** 警報中每隔多久再響一次（毫秒）；0 不重複 */
    alarmInterval?: number;
    /** 依嚴重程度排序（超限、斷線、預警在前） */
    sortBySeverity?: boolean;
    /** 顯示走勢 */
    showTrend?: boolean;
    sound?: boolean;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    acknowledge: (id: string) => boolean;
    acknowledgeAll: () => number;
    levels: import("vue").ComputedRef<Map<string, EnvLevel>>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    alarm: (sensor: EnvSensor, level: EnvLevel) => any;
    warn: (sensor: EnvSensor) => any;
    acknowledge: (sensor: EnvSensor) => any;
    recover: (sensor: EnvSensor, from: EnvLevel) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onAlarm?: ((sensor: EnvSensor, level: EnvLevel) => any) | undefined;
    onWarn?: ((sensor: EnvSensor) => any) | undefined;
    onAcknowledge?: ((sensor: EnvSensor) => any) | undefined;
    onRecover?: ((sensor: EnvSensor, from: EnvLevel) => any) | undefined;
}>, {
    sound: boolean;
    alarmInterval: number;
    staleAfter: number;
    sortBySeverity: boolean;
    showTrend: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
