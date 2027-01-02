interface ChptRefreshControlProps {
    /** 抓資料的函式（可以 async）；拿到 AbortSignal，丟錯算失敗 */
    refresh: (signal: AbortSignal | undefined) => unknown;
    /** 自動更新間隔（毫秒，v-model:interval）；0 = 關閉。不綁時元件自己管 */
    interval?: number;
    /** 可選的間隔（毫秒）；只有一個時不顯示選單 */
    intervals?: number[];
    /** 把使用者選的間隔記在 localStorage 的鍵 */
    persistKey?: string;
    /** 一開始先抓一次 */
    immediate?: boolean;
    /** 分頁在背景時暫停 */
    pauseWhenHidden?: boolean;
    /** 斷線時暫停 */
    pauseWhenOffline?: boolean;
    /** 失敗後間隔上限（毫秒） */
    maxBackoff?: number;
    disabled?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptRefreshControlProps, {
    /** 立刻更新一次 */
    refresh: () => Promise<boolean>;
    pause: () => void;
    resume: () => void;
    loading: Readonly<import("vue").Ref<boolean, boolean>>;
    lastUpdated: Readonly<import("vue").Ref<number | null, number | null>>;
    error: Readonly<import("vue").Ref<unknown, unknown>>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    error: (error: unknown) => any;
    success: (result: unknown) => any;
    "update:interval": (ms: number) => any;
}, string, import("vue").PublicProps, Readonly<ChptRefreshControlProps> & Readonly<{
    onError?: ((error: unknown) => any) | undefined;
    onSuccess?: ((result: unknown) => any) | undefined;
    "onUpdate:interval"?: ((ms: number) => any) | undefined;
}>, {
    disabled: boolean;
    immediate: boolean;
    interval: number;
    intervals: number[];
    persistKey: string;
    pauseWhenHidden: boolean;
    pauseWhenOffline: boolean;
    maxBackoff: number;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
