import { type AsyncStatus } from '../shared/useAsync';
/** useAsync 回傳值裡用得到的部分（也可以自己組） */
export interface AsyncStateSource {
    status: {
        value: AsyncStatus;
    };
    data: {
        value: unknown;
    };
    error: {
        value: unknown;
    };
    refreshing: {
        value: boolean;
    };
    reload?: () => unknown;
}
interface ChptAsyncStateProps {
    /** useAsync 的回傳值 */
    state?: AsyncStateSource;
    /** 不用 useAsync 時：載入中 */
    loading?: boolean;
    /** 不用 useAsync 時：錯誤（有值就顯示錯誤） */
    error?: unknown;
    /** 不用 useAsync 時：資料 */
    data?: unknown;
    /** 不用 useAsync 時：是否為空；不給時依 data 判斷（null / 空陣列 / items 為空） */
    empty?: boolean;
    /** 重試；給 state 時預設是 state.reload */
    retry?: () => unknown;
    /** 骨架列數 */
    skeletonRows?: number;
    /** 最小高度（CSS），避免狀態切換時版面跳動 */
    minHeight?: string;
    errorTitle?: string;
    emptyTitle?: string;
    emptyDescription?: string;
    emptyIcon?: string;
}
declare var __VLS_1: {}, __VLS_8: {
    error: unknown;
    retry: (() => unknown) | undefined;
}, __VLS_25: {
    retry: (() => unknown) | undefined;
}, __VLS_32: {
    data: unknown;
    refreshing: boolean;
};
type __VLS_Slots = {} & {
    loading?: (props: typeof __VLS_1) => any;
} & {
    error?: (props: typeof __VLS_8) => any;
} & {
    empty?: (props: typeof __VLS_25) => any;
} & {
    default?: (props: typeof __VLS_32) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptAsyncStateProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<ChptAsyncStateProps> & Readonly<{}>, {
    error: undefined;
    data: undefined;
    empty: boolean;
    loading: boolean;
    state: AsyncStateSource;
    minHeight: string;
    retry: () => unknown;
    skeletonRows: number;
    errorTitle: string;
    emptyTitle: string;
    emptyDescription: string;
    emptyIcon: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
