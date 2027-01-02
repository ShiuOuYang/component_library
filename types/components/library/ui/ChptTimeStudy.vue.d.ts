import { type StudyElement, type StudyReading, type StudyResult } from '../shared/timeStudy';
type __VLS_Props = {
    /** 量測紀錄（v-model） */
    modelValue: StudyReading[];
    /** 作業要素（依順序） */
    elements: StudyElement[];
    /** 寬放（%） */
    allowance?: number;
    /** 目標循環數 */
    targetCycles?: number;
    /** 空白鍵按下一要素 */
    hotkey?: boolean;
    /** 標題 */
    title?: string;
    disabled?: boolean;
};
/** 開始（或接續下一個循環） */
declare function start(): boolean;
/** 記錄目前要素，換到下一個 */
declare function next(): StudyReading | null;
/** 停止；目前這個要素的時間不記錄 */
declare function stop(): void;
/** 剔除或恢復一筆 */
declare function toggleExclude(c: number, element: string): StudyReading | null;
/** 清除全部量測 */
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    start: typeof start;
    next: typeof next;
    stop: typeof stop;
    reset: typeof reset;
    toggleExclude: typeof toggleExclude;
    result: import("vue").ComputedRef<StudyResult>;
    running: import("vue").Ref<boolean, boolean>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (readings: StudyReading[]) => any;
    complete: (result: StudyResult) => any;
    reading: (reading: StudyReading) => any;
    exclude: (reading: StudyReading) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    "onUpdate:modelValue"?: ((readings: StudyReading[]) => any) | undefined;
    onComplete?: ((result: StudyResult) => any) | undefined;
    onReading?: ((reading: StudyReading) => any) | undefined;
    onExclude?: ((reading: StudyReading) => any) | undefined;
}>, {
    disabled: boolean;
    title: string;
    hotkey: boolean;
    allowance: number;
    targetCycles: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
