import { type ProcessTimer, type StartTimerOptions } from '../shared/processTimers';
export interface ProcessTimerPreset {
    label: string;
    /** 毫秒 */
    duration: number;
}
type __VLS_Props = {
    /** 槽位 */
    modelValue: ProcessTimer[];
    /** 開始時可選的時間（例如「烘烤 4 小時」「固化 30 分」）；沒給時用各槽位的 duration */
    presets?: ProcessTimerPreset[];
    /** 剩下多少毫秒時變成警示色（預設 60 秒） */
    warnBefore?: number;
    /** 到點後每隔多久再響一次（毫秒）；0 不重複 */
    alarmInterval?: number;
    /** 可以暫停 */
    allowPause?: boolean;
    sound?: boolean;
    disabled?: boolean;
};
declare function start(id: string, options?: Omit<StartTimerOptions, 'now'>): boolean;
declare function pause(id: string): boolean;
declare function resume(id: string): boolean;
declare function acknowledge(id: string): boolean;
declare function take(id: string): boolean;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    start: typeof start;
    pause: typeof pause;
    resume: typeof resume;
    stop: (id: string) => boolean;
    acknowledge: typeof acknowledge;
    take: typeof take;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    pause: (timer: ProcessTimer) => any;
    stop: (timer: ProcessTimer, elapsed: number) => any;
    due: (timer: ProcessTimer) => any;
    start: (timer: ProcessTimer) => any;
    "update:modelValue": (timers: ProcessTimer[]) => any;
    take: (timer: ProcessTimer, overdue: number) => any;
    resume: (timer: ProcessTimer) => any;
    acknowledge: (timer: ProcessTimer) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onPause?: ((timer: ProcessTimer) => any) | undefined;
    onStop?: ((timer: ProcessTimer, elapsed: number) => any) | undefined;
    onDue?: ((timer: ProcessTimer) => any) | undefined;
    onStart?: ((timer: ProcessTimer) => any) | undefined;
    "onUpdate:modelValue"?: ((timers: ProcessTimer[]) => any) | undefined;
    onTake?: ((timer: ProcessTimer, overdue: number) => any) | undefined;
    onResume?: ((timer: ProcessTimer) => any) | undefined;
    onAcknowledge?: ((timer: ProcessTimer) => any) | undefined;
}>, {
    disabled: boolean;
    presets: ProcessTimerPreset[];
    sound: boolean;
    alarmInterval: number;
    warnBefore: number;
    allowPause: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
