import { type TallyCategory, type TallyCounts } from '../shared/tally';
/**
 * ChptTallyCounter（CHPT 主題） - 計數器
 *
 * 目檢、抽檢、點數：每看一個就按一下它屬於哪一類（良品、刮傷、凹痕…），隨時看得到合計與良率。
 * - 大按鈕好按（戴手套、觸控螢幕）；數字鍵 1–9 對應分類，眼睛不用離開工件
 * - 按錯了用「復原」或 Ctrl+Z / Backspace 退回上一筆（會顯示退的是哪一類）
 * - tone: 'good' 的分類計入良率；target 顯示進度，達到時送 target 事件並報讀
 * - 歸零要再確認一次；sound 時按一下嗶一聲（不良是另一種聲音，受全站靜音控制）
 * - v-model 是 { [key]: 次數 }，可以存起來、換頁回來接著數
 */
interface ChptTallyCounterProps {
    /** 分類：{ key, label, tone?, hotkey?, disabled? } */
    categories: TallyCategory[];
    /** 各分類次數（v-model） */
    modelValue?: TallyCounts;
    /** 目標數量（合計） */
    target?: number;
    /** 數字鍵快捷鍵（同一頁有多個計數器時只開一個） */
    hotkeys?: boolean;
    /** 按下時的提示音 */
    sound?: boolean;
    /** 每列幾個按鈕；不給時依寬度自動排 */
    columns?: number;
    size?: 'md' | 'lg';
    /** 可以復原的步數 */
    undoLimit?: number;
    label?: string;
    disabled?: boolean;
}
declare function add(key: string): void;
declare function undo(): void;
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptTallyCounterProps, {
    add: typeof add;
    undo: typeof undo;
    reset: typeof reset;
    counts: import("vue").ShallowRef<TallyCounts, TallyCounts>;
    summary: import("vue").ComputedRef<import("../core.js").TallySummary>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    reset: (previous: TallyCounts) => any;
    target: (counts: TallyCounts) => any;
    count: (key: string, delta: 1 | -1, counts: TallyCounts) => any;
    "update:modelValue": (counts: TallyCounts) => any;
}, string, import("vue").PublicProps, Readonly<ChptTallyCounterProps> & Readonly<{
    onReset?: ((previous: TallyCounts) => any) | undefined;
    onTarget?: ((counts: TallyCounts) => any) | undefined;
    onCount?: ((key: string, delta: 1 | -1, counts: TallyCounts) => any) | undefined;
    "onUpdate:modelValue"?: ((counts: TallyCounts) => any) | undefined;
}>, {
    disabled: boolean;
    target: number;
    label: string;
    columns: number;
    size: "md" | "lg";
    modelValue: TallyCounts;
    sound: boolean;
    hotkeys: boolean;
    undoLimit: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
