/**
 * v-disabled — 停用，但有焦點時先不真的停用
 *
 * 按下去之後自己停用的控制項很多：送出後等回應、翻到最後一頁、減到最小值。瀏覽器會把焦點從停用的控制項上丟掉，
 * 用鍵盤的人就看不出現在在哪裡，好了之後要重新找回來；掃描槍接著掃的下一筆也沒有地方可以輸入。
 *
 * 有焦點時改標 aria-disabled：看起來一樣是停用的（樣式要同時寫 disabled: 與 aria-disabled:），按了、打字都沒有反應，
 * 螢幕閱讀器會說它停用了，焦點留在原地；焦點離開後才真的停用。沒有焦點的跟 :disabled 一樣。
 *
 * <fieldset> 停用的是整塊，沒辦法只留一個：恢復之後把焦點還給原本那一個（這中間使用者自己去了別的地方就不動）。
 *
 * 用法：<button type="button" v-disabled="saving">…</button>
 * 元件庫裡的 button / input / select / textarea / fieldset 都用這個，不用 :disabled（tests/shared/focusRules.spec.ts 會檢查）
 */
import type { ObjectDirective } from 'vue';
type Control = HTMLButtonElement | HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLFieldSetElement;
export declare const vDisabled: ObjectDirective<Control, boolean | undefined>;
export {};
