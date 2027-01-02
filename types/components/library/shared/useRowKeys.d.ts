import { type ComputedRef } from 'vue';
/**
 * useRowKeys — 沒有編號的列也有穩定的 key
 *
 * v-for 用第幾列當 key 的話，前面多一筆，下面每一列的輸入框、焦點都換成別筆的；用物件當 key 的話，
 * 資料更新（或外面每打一個字就換一個新物件）時整列重建，打到一半的字和焦點不見。
 * 這裡記住每一列的 key，更新後照 matchRows 認出是同一列的沿用。
 *
 * ```ts
 * const keys = useRowKeys(() => props.items, (item) => item.id)
 * // <li v-for="(item, i) in props.items" :key="keys[i]">
 * ```
 */
export declare function useRowKeys<T>(rows: () => readonly T[], idOf?: (row: T) => unknown): ComputedRef<readonly number[]>;
/**
 * 更新後的每一列原本是第幾列；新的是 -1。依序認：
 *
 * 1. 編號一樣。有編號的只看編號，不同就是別的一列；沒有編號的才往下認
 * 2. 同一個物件
 * 3. 內容一樣；同樣內容的不只一列時，同一個位置的優先，再來是離最近的
 * 4. 旁邊那一列認出來了，原本在它旁邊的還沒有人認：就是它，內容改了（正在打字的那一列）
 * 5. 剩下的看位置
 */
export declare function matchRows<T>(before: readonly T[], now: readonly T[], idOf?: (row: T) => unknown): number[];
