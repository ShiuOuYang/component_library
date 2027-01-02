import { type TimelineEvent } from '../shared/timeScrubber';
import type { ChartSync } from '../charts/composables/useChartSync';
/**
 * ChptTimeScrubber（CHPT 主題） - 時間軸回放
 *
 * 用途：把一段時間的資料「重播」—— 異常前後機台參數怎麼變、一個班的狀態怎麼演變。
 *   - 播放頭（v-model）可拖曳、點軌道跳過去；播放時依倍速（v-model:speed）往前走，到結尾停止（或 loop）
 *   - 事件標記（警報、換線、停機）：點了跳到那個時間；上一個 / 下一個事件按鈕
 *   - 範圍（v-model:range）：拖兩端的把手只看一段，播放只在範圍內
 *   - sync：傳入 useChartSync() 的結果，播放頭同步到圖表的十字線、範圍同步到圖表的 X 軸
 *   - 鍵盤：播放頭 ←→ 步進（Shift ×10）、Home / End、PageUp / PageDown 上一個 / 下一個事件、空白鍵播放 / 暫停
 */
interface ChptTimeScrubberProps {
    start: string | number | Date;
    end: string | number | Date;
    /** v-model：播放頭的時間（毫秒） */
    modelValue?: string | number | Date | null;
    /** v-model:range：只看這一段；null 為全部 */
    range?: [number, number] | null;
    events?: TimelineEvent[];
    /** v-model:playing */
    playing?: boolean;
    /** v-model:speed：倍速（1 = 真實時間） */
    speed?: number;
    speeds?: number[];
    loop?: boolean;
    /** 鍵盤步進（毫秒）；不給時依總長度 */
    step?: number | null;
    rangeSelectable?: boolean;
    /** useChartSync() 的結果：播放頭 → 十字線、範圍 → X 軸 */
    sync?: ChartSync | null;
    timeFormat?: ((ms: number) => string) | null;
    label?: string;
}
declare function seek(ms: number): void;
declare function play(): void;
declare function pause(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptTimeScrubberProps, {
    play: typeof play;
    pause: typeof pause;
    seek: typeof seek;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (value: number) => any;
    "update:range": (value: [number, number] | null) => any;
    "update:playing": (value: boolean) => any;
    "update:speed": (value: number) => any;
    "event-click": (event: TimelineEvent) => any;
}, string, import("vue").PublicProps, Readonly<ChptTimeScrubberProps> & Readonly<{
    "onUpdate:modelValue"?: ((value: number) => any) | undefined;
    "onUpdate:range"?: ((value: [number, number] | null) => any) | undefined;
    "onUpdate:playing"?: ((value: boolean) => any) | undefined;
    "onUpdate:speed"?: ((value: number) => any) | undefined;
    "onEvent-click"?: ((event: TimelineEvent) => any) | undefined;
}>, {
    playing: boolean;
    label: string;
    step: number | null;
    range: [number, number] | null;
    modelValue: string | number | Date | null;
    sync: ChartSync | null;
    speed: number;
    events: TimelineEvent[];
    speeds: number[];
    loop: boolean;
    rangeSelectable: boolean;
    timeFormat: ((ms: number) => string) | null;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
