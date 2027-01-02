/**
 * ChptSteps（CHPT 主題） - 步驟條元件
 *
 * 特性：
 * - 以 steps 陣列定義步驟與狀態
 * - 支援 pending / process / done 三種狀態
 * - 完整 Props / Emits 型別定義
 */
type StepStatus = 'pending' | 'process' | 'done';
interface StepItem {
    title: string;
    status?: StepStatus;
}
interface ChptStepsProps {
    /** 步驟定義 */
    steps?: StepItem[];
    /** 是否顯示標題 */
    showLabel?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptStepsProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptStepsProps> & Readonly<{}>, {
    steps: StepItem[];
    showLabel: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
