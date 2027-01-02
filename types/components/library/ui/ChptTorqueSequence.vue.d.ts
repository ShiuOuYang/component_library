import { type TorqueAttempt, type TorquePoint, type TorqueReading, type TorqueSpec } from '../shared/torqueSequence';
type __VLS_Props = {
    /** 這一件的嘗試紀錄（v-model）；換下一件時清空 */
    modelValue: TorqueAttempt[];
    /** 鎖附位置（依順序） */
    points: TorquePoint[];
    /** 整體規格；各位置可以覆寫 */
    spec: TorqueSpec;
    /** 必須照順序鎖；false 時可以點選位置 */
    ordered?: boolean;
    /** 每顆最多鎖幾次（含第一次）；0 不限 */
    maxAttempts?: number;
    /** 工件圖 */
    image?: string;
    /** 圖的長寬比（CSS aspect-ratio） */
    aspect?: string;
    /** 扭力單位 */
    unit?: string;
    /** 顯示手動輸入（沒有連線的扭力扳手） */
    manual?: boolean;
    /** 全部合格後多久自動清空換下一件（毫秒）；0 不自動 */
    autoReset?: number;
    sound?: boolean;
    disabled?: boolean;
};
/** 送一筆結果（給目前這一顆）；回傳判定，沒有可鎖的位置時回傳 null */
declare function submit(reading: TorqueReading): TorqueAttempt | null;
declare function select(id: string): boolean;
declare function reset(): void;
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {
    submit: typeof submit;
    select: typeof select;
    reset: typeof reset;
    progress: import("vue").ComputedRef<import("../core.js").TorqueProgress>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    reset: () => any;
    attempt: (attempt: TorqueAttempt, point: TorquePoint) => any;
    pass: (attempts: TorqueAttempt[]) => any;
    fail: (point: TorquePoint, attempts: TorqueAttempt[]) => any;
    "update:modelValue": (attempts: TorqueAttempt[]) => any;
    retry: (point: TorquePoint, attempt: TorqueAttempt) => any;
}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{
    onReset?: (() => any) | undefined;
    onAttempt?: ((attempt: TorqueAttempt, point: TorquePoint) => any) | undefined;
    onPass?: ((attempts: TorqueAttempt[]) => any) | undefined;
    onFail?: ((point: TorquePoint, attempts: TorqueAttempt[]) => any) | undefined;
    "onUpdate:modelValue"?: ((attempts: TorqueAttempt[]) => any) | undefined;
    onRetry?: ((point: TorquePoint, attempt: TorqueAttempt) => any) | undefined;
}>, {
    disabled: boolean;
    image: string;
    unit: string;
    manual: boolean;
    aspect: string;
    sound: boolean;
    autoReset: number;
    ordered: boolean;
    maxAttempts: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
