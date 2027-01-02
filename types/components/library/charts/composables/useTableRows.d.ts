import { type ComputedRef } from 'vue';
/** 隱藏表格最多列幾列 */
export declare const TABLE_ROWS = 500;
/**
 * 給螢幕閱讀器的隱藏表格要列哪幾列
 *
 * ✅ 一筆一列、一列好幾格：五千筆就是三萬多個看不到的元素，佔掉大半的時間，也沒有人聽得完。
 * 只列前面的，總共幾筆寫在標題（note 接在 <caption> 後面）；要全部的資料用外框的資料表或下載
 */
export declare function useTableRows<T>(rows: () => readonly T[]): {
    list: ComputedRef<readonly T[]>;
    note: ComputedRef<string>;
};
