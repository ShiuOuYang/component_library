import { type ComputedRef, type WritableComputedRef } from 'vue';
/**
 * useActiveItem — 「停在哪一項」跟著那一項走，不是記第幾個
 *
 * 清單開著、用方向鍵停在某一項時，選項剛好更新了（前面多一筆、順序變了）。只記「第幾個」的話，
 * 反白會換到別的項目上，接著按 Enter 就選錯。
 *
 * ```ts
 * const active = useActiveItem(() => rows.value, { keyOf: (row) => row.id, skip: (row) => row.disabled })
 * active.reset()                            // 打開時：停在預設的那一個
 * active.index.value = active.next(1)       // 按 ↓
 * active.index.value                        // 那一項現在是第幾個；不見了是 -1，按 Enter 不會選到別的
 * ```
 */
export interface ActiveItemOptions<T> {
    /** 用什麼認：編號、值 */
    keyOf: (row: T) => unknown;
    /** 停不住的（停用） */
    skip?: (row: T) => boolean | undefined;
    /** 還沒自己移過時停在第幾個（first 是第一個停得住的）；一開始沒有資料的，載入後才停過去 */
    initial?: (first: number) => number;
    /**
     * 焦點真的在項目上的（選單、工具列）才要：那一項不見了時 useKeepFocus 把焦點停在 box 上，
     * 又回來了（重新載入時先清空）就用 focus 放回去
     */
    back?: {
        box: () => Element | null | undefined;
        focus: (index: number) => void;
    };
}
export interface ActiveItem {
    /** 停著的是第幾個；沒有停在任何一個是 -1。設定它就是「自己移過了」 */
    index: WritableComputedRef<number>;
    /** 停著的是誰：要捲過去、要報讀的看這個，資料更新時不會變 */
    key: ComputedRef<unknown>;
    /** 往這個方向走，從第幾個算起；停著的那一項不見了時，加一格剛好是補上它位置的那一個 */
    from: (dir: number) => number;
    /** 往前（-1）、往後（1）一項是第幾個：跳過停不住的、頭尾相接；都停不住是 -1 */
    next: (dir: 1 | -1) => number;
    /** 第一個（1）、最後一個（-1）停得住的 */
    first: (dir?: 1 | -1) => number;
    /** 回到預設的那一個（剛打開、換了搜尋字） */
    reset: () => void;
    /** 自己移過了（方向鍵、滑鼠） */
    moved: () => boolean;
}
export declare function useActiveItem<T>(rows: () => readonly T[], { keyOf, skip, initial, back }: ActiveItemOptions<T>): ActiveItem;
