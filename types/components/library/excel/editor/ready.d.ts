import { type ObjectDirective } from 'vue';
/**
 * 焦點在表格上時，作用中那一格裡放一個看不見的輸入框，隨時可以打字；開始打了就顯示出來，變成那一格的編輯框。
 *
 * ⚠️ 輸入法只在輸入框裡才有作用。焦點停在表格本身的話，用注音、拼音打的第一個鍵會變成英文字母打進去，
 *    要先點兩下或按 F2 才打得了中文。
 *
 * 走到哪一格，螢幕閱讀器也唸得出來（輸入框的名稱是那一格的位置和內容），所以唯讀的也放。
 *
 * 用手指點的不放：不然點一下格子螢幕鍵盤就跳出來，蓋住半個畫面。
 *
 * @param grid 表格（可以捲動的那一塊）
 */
export declare function useReady(grid: () => HTMLElement | null): {
    ready: import("vue").Ref<boolean, boolean>;
    ring: import("vue").Ref<boolean, boolean>;
    /** 焦點放到表格上；已經在裡面的不動 */
    focus(): void;
    /** 焦點離開輸入框一下再回來：組字中的字會收進來 */
    flush(): void;
    /** 表格本身拿到焦點；傳回是不是從外面進來的 */
    onFocus(e: FocusEvent): boolean;
    /** 焦點離開表格了嗎。只是切到別的視窗的不算，回來時還在這裡 */
    onFocusout(e: FocusEvent): boolean;
    onPress(e: PointerEvent): void;
    /** 焦點停在表格本身還收得到按鍵：接著實體鍵盤，不用怕螢幕鍵盤跳出來 */
    onKey(): void;
    /** 掛在每一格的輸入框上：放好了就接過焦點，要拿掉時先還給表格 */
    vCellInput: ObjectDirective<HTMLElement>;
};
