/**
 * useUrlState — 把篩選 / 分頁 / 排序同步到網址
 *
 * 清單頁的條件放在網址上，重新整理不會不見、可以把連結貼給同事、上一頁回得去。
 * ```ts
 * const { state, reset } = useUrlState({ q: '', page: 1, abnormal: false, line: urlField.array() }, { debounce: 300 })
 * // state.page = 2  →  ?page=2；按上一頁 → state.page 回到 1
 * const page = useUrlParam('page', 1) // 只要一個參數時
 * ```
 * - 型別由預設值推斷（字串 / 數字 / 布林）；陣列、日期、自訂格式用 urlField 指定
 * - 等於預設值的參數不寫進網址（網址保持乾淨），其他人加的參數原樣保留
 * - 有 vue-router 時用 router.replace / push，沒有時用 history.replaceState / pushState，並監聽上一頁 / 下一頁
 * - 同一個 tick 裡多個 useUrlState 的變更合併成一次寫入（router 是非同步的，分開寫會互相蓋掉）
 * - `prefix`：同一頁有兩張清單時用來分開參數（`wo.page`、`ng.page`）
 */
import { type ComputedRef, type WritableComputedRef } from 'vue';
import type { Router } from 'vue-router';
/** 一個網址參數怎麼讀寫；raw 是同名參數的所有值（?line=A&line=B → ['A', 'B']） */
export interface UrlField<T> {
    parse: (raw: string[]) => T | undefined;
    stringify: (value: T) => string[];
    default: T;
}
type FieldSpec<T> = T | UrlField<T>;
type Unwrap<F> = F extends UrlField<infer T> ? T : F extends number ? number : F extends string ? string : F extends boolean ? boolean : F;
export type UrlStateValues<D> = {
    [K in keyof D]: Unwrap<D[K]>;
};
/** 內建欄位型別 */
export declare const urlField: {
    string(def?: string): UrlField<string>;
    number(def?: number): UrlField<number>;
    boolean(def?: boolean): UrlField<boolean>;
    /** 可以是空的字串（null 表示沒給） */
    nullableString(def?: string | null): UrlField<string | null>;
    /** 陣列：預設是字串陣列；給 item 可以是數字等 */
    array<T = string>(item?: UrlField<T>, def?: T[]): UrlField<T[]>;
    /** 日期（YYYY-MM-DD，本地時間） */
    date(def?: Date | null): UrlField<Date | null>;
};
export interface UseUrlStateOptions {
    /** 變更寫進網址的方式：replace（預設，不產生上一頁紀錄）或 push */
    history?: 'replace' | 'push';
    /** 狀態變動後延遲多久才寫進網址（打字搜尋用），預設 0 */
    debounce?: number;
    /** 參數名稱前綴（同一頁有多組狀態時） */
    prefix?: string;
    /** 在元件外（例如 Pinia store）使用時直接給 router；元件內會自動取得 */
    router?: Router | null;
}
export interface UseUrlStateReturn<V> {
    /** 狀態（reactive）；改它就會寫進網址 */
    state: V;
    /** 全部回到預設值 */
    reset: () => void;
    /** 目前狀態對應的網址參數（不含等於預設值的） */
    query: ComputedRef<Record<string, string[]>>;
}
export declare function useUrlState<D extends Record<string, any>>(defaults: D, options?: UseUrlStateOptions): UseUrlStateReturn<UrlStateValues<D>>;
/** 只需要一個參數時：回傳可寫的 ref */
export declare function useUrlParam<T>(name: string, defaultValue: FieldSpec<T>, options?: UseUrlStateOptions): WritableComputedRef<Unwrap<FieldSpec<T>>>;
export default useUrlState;
