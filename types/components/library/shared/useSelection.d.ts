/**
 * useSelection — 清單 / 表格的選取邏輯
 *
 * 每個清單都要重寫一次的那段：點選、Ctrl（Mac ⌘）加選、Shift 範圍選取、全選與半選、
 * 停用的項目跳過、資料重新載入後只保留還存在的選取。畫面自己畫，這裡只管「選了哪些」。
 *
 * ```ts
 * const sel = useSelection(() => orders.value, { key: 'id' })
 * // <li v-for="o in orders" :aria-selected="sel.isSelected(o)" @click="sel.toggle(o, $event)" @keydown="sel.handleKey($event, o)">
 * // 全選：<ChptCheckbox :checked="sel.allSelected.value" :indeterminate="sel.someSelected.value" @change="sel.toggleAll()" />
 * // 批次動作：api.close(sel.selectedKeys.value)
 * ```
 *
 * - clickBehavior 'toggle'（預設，勾選清單）：點一下切換這一項；'replace'（檔案總管）：點一下只選這一項，Ctrl / ⌘ 才是加選
 * - Shift + 點選：從上一次點的項目（錨點）選到這一項；Ctrl + Shift 時加到既有的選取上
 * - handleKey：Space 切換（Shift + Space 範圍）、Ctrl / ⌘ + A 全選、Esc 清除；放在列裡的輸入框、按鈕按鍵照常是它們的
 * - isSelectable：停用的項目不會被選到（範圍、全選都會跳過）
 * - max：最多選幾個
 * - items 變了：預設移除已經不存在的選取；keepMissing（伺服器分頁）時保留
 */
import { type ComputedRef, type MaybeRefOrGetter, type ShallowRef } from 'vue';
export type SelectionKey = string | number;
export interface UseSelectionOptions<T> {
    /** 項目的唯一鍵：欄位名稱或函式；預設是項目本身（字串 / 數字清單） */
    key?: keyof T | ((item: T) => SelectionKey);
    /** false 時只能選一個 */
    multiple?: boolean;
    /** 一般點選時的行為（見上方說明） */
    clickBehavior?: 'toggle' | 'replace';
    /** 一開始選取的鍵 */
    initial?: readonly SelectionKey[];
    /** 可以被選取的項目 */
    isSelectable?: (item: T) => boolean;
    /** 最多選幾個 */
    max?: number;
    /** items 變了也保留已不存在的選取（伺服器分頁時跨頁保留） */
    keepMissing?: boolean;
    /** 選取改變 */
    onChange?: (keys: SelectionKey[]) => void;
}
/** 點選事件的修飾鍵（MouseEvent、KeyboardEvent 都符合） */
export interface SelectionModifiers {
    shiftKey?: boolean;
    ctrlKey?: boolean;
    metaKey?: boolean;
}
export interface UseSelectionReturn<T> {
    /** 選取的鍵（Set，唯讀；用下面的函式改） */
    selected: Readonly<ShallowRef<ReadonlySet<SelectionKey>>>;
    /** 依 items 順序的鍵；keepMissing 時不在 items 裡的鍵排在最後 */
    selectedKeys: ComputedRef<SelectionKey[]>;
    /** 選取的項目（只含目前 items 裡的） */
    selectedItems: ComputedRef<T[]>;
    count: ComputedRef<number>;
    /** 可選的項目全部選了（沒有可選的項目時是 false） */
    allSelected: ComputedRef<boolean>;
    /** 有選、但不是全部（全選框的半選狀態） */
    someSelected: ComputedRef<boolean>;
    isSelected: (itemOrKey: T | SelectionKey) => boolean;
    /** 點選：依修飾鍵處理切換、加選、範圍 */
    toggle: (item: T, modifiers?: SelectionModifiers) => void;
    select: (items: T | readonly T[]) => void;
    deselect: (items: T | readonly T[]) => void;
    /** 直接設定選取的鍵 */
    setSelected: (keys: Iterable<SelectionKey>) => void;
    selectAll: () => void;
    clear: () => void;
    /** 全選 ↔ 全部取消 */
    toggleAll: () => void;
    /** 處理 Space / Ctrl+A / Esc；有處理時回傳 true（並 preventDefault） */
    handleKey: (event: KeyboardEvent, item?: T) => boolean;
}
export declare function useSelection<T>(items: MaybeRefOrGetter<readonly T[]>, options?: UseSelectionOptions<T>): UseSelectionReturn<T>;
