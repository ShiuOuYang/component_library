export interface ChptCronInputProps {
    /** cron 表達式（v-model，5 欄：分 時 日 月 週） */
    modelValue?: string;
    /** 列出接下來幾次執行時間（0 不列） */
    showNext?: number;
    /** 計算下次執行的起點；不給時用現在 */
    now?: number | Date | null;
    readonly?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptCronInputProps, {
    /** 目前是否有效 */
    valid: import("vue").ComputedRef<boolean>;
    /** 可讀說明 */
    description: import("vue").ComputedRef<string>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    "update:modelValue": (expr: string) => any;
}, string, import("vue").PublicProps, Readonly<ChptCronInputProps> & Readonly<{
    "onUpdate:modelValue"?: ((expr: string) => any) | undefined;
}>, {
    now: number | Date | null;
    modelValue: string;
    readonly: boolean;
    showNext: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
