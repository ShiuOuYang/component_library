/**
 * 打字的輸入框：不被中文輸入法、也不被畫面更新打斷
 *
 * - isImeKey(event)：這一下按鍵是輸入法在用的（選字、確認、取消），不是要送出、選選項或關掉視窗
 * - isInnerKey(event)：這一下按鍵是放在裡面的輸入框、按鈕要用的，外層不要拿去移動、選取
 * - isShortcut(event)：這一下是瀏覽器、系統的快捷鍵（按著 Ctrl、⌘ 或 Alt），不是要移動、縮放、改內容
 * - v-value：取代輸入框的 :value
 *   - 組字中（還是注音、拼音）不觸發 @input，選好字才觸發一次
 *   - 內容被改寫時（轉大寫、加千分位）游標留在原來的地方，不跳到最後
 *   - 打的字外面沒有全收（只收數字、去掉空白、超過上限），離開時照收下的顯示；打的時候不改，字才不會打到一半不見
 *   - v-value.lazy：離開或按 Enter 才收的（搭配 @change）。打到一半畫面更新 —— 定時刷新、倒數計時 —— 不把打的字蓋掉；
 *     送出去了外面沒收下（超過範圍、確認視窗按了取消），改回原本的
 * - v-live：加在 v-model 的輸入框上，在 Android 也能邊打邊找
 *
 * 手機、平板的螢幕鍵盤：
 * - v-bind="AS_TYPED"：編號、代碼、搜尋字照打的送出，不自動改字
 * - useEnterHint()：按 Enter 要做事的，鍵盤上的 Enter 才不會變成「下一個」
 * - useNumberKeyboard()：打數字用哪一種鍵盤（要負號的、要小數點的）
 *
 * 元件庫裡打字的輸入框都用這些，不用 :value（tests/shared/typingRules.spec.ts、keyboardRules.spec.ts 會檢查）
 */
import { type ComputedRef, type ObjectDirective } from 'vue';
type Field = HTMLInputElement | HTMLTextAreaElement;
/**
 * 輸入法正在用這一下按鍵
 *
 * 只看 isComposing 不夠：Safari 先結束組字才送確認用的 Enter，只剩 keyCode 229 認得出來
 */
export declare function isImeKey(event: KeyboardEvent): boolean;
/**
 * 按鍵是裡面的輸入框、按鈕要用的（使用者從插槽放進來的）
 *
 * 清單、樹、格線的方向鍵、空白鍵、Enter 掛在外層，裡面放了輸入框時會連字都打不進去。
 * 裡面已經用掉的（preventDefault）也算
 */
export declare function isInnerKey(event: KeyboardEvent): boolean;
/**
 * 按著 Ctrl、⌘ 或 Alt 的是瀏覽器、系統的快捷鍵：上一頁、列印、全選、複製、放大網頁、切換分頁、回到頁首
 *
 * 只看 event.key 的話，Ctrl+A 會被當成 a、Alt+← 會被當成 ←：不只瀏覽器的功能沒有反應，還會改到資料。
 * 用方向鍵、字母、數字、＋－ 操作的元件，最前面先放行（tests/shared/shortcutRules.spec.ts 會檢查）
 */
export declare function isShortcut(event: Pick<KeyboardEvent, 'ctrlKey' | 'metaKey' | 'altKey'>): boolean;
/**
 * 組字中的內容還不能用（自己處理 compositionstart 的元件用）。
 * Android 的英文鍵盤打英文也算組字，要按空白才結束：那裡只有注音算還沒打好，其他的邊打邊收
 */
export declare function isUnfinished(event: Event): boolean;
export declare const vValue: ObjectDirective<Field, unknown, 'lazy'>;
export declare const vLive: ObjectDirective<Field>;
/**
 * 編號、代碼、搜尋字：手機鍵盤打什麼就是什麼，不自動改（ChptInput 加 `code` 就好）
 *
 * 沒寫的話 iPhone 會把第一個字母改成大寫、把不認得的字換成字典裡的（smt → set），" 和 -- 換成 “ ” 和 —；
 * 多半是按空白、點到別的地方才換，打的人不會發現。Android 會換字、記住打過的
 */
export declare const AS_TYPED: {
    readonly autocomplete: "off";
    readonly autocapitalize: "none";
    readonly autocorrect: "off";
    readonly spellcheck: "false";
};
/**
 * 元件外面接了 @keydown、@enter（多半是按 Enter 查詢、新增）：`:enterkeyhint="enterHint()"`
 *
 * 沒寫 enterkeyhint 時，後面還有別的輸入框的話，Android 的鍵盤把 Enter 換成「下一個」，按了只跳到下一格，
 * 收不到 keydown。沒接的不寫：填表單時「下一個」才方便
 */
export declare function useEnterHint(): () => 'enter' | undefined;
/**
 * 打數字用哪一種鍵盤：整數 numeric、有小數 decimal
 *
 * 可以是負的時候：iPhone 的數字鍵盤沒有負號，只能用一般的；Android 的 decimal 沒有、numeric 有
 */
export declare function useNumberKeyboard(needs: () => {
    negative: boolean;
    decimal: boolean;
}): ComputedRef<'numeric' | 'decimal' | 'text'>;
/** 中文鍵盤打的數字：全形的（１２．５、－５）、句號當小數點（12。5） */
export declare const plainNumber: (text: string) => string;
export {};
