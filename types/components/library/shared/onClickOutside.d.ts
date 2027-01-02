import { type Ref } from 'vue';
/**
 * onClickOutside — 點到元件外面時收起來（下拉選單、彈出面板）
 *
 * - 從外面按下去、在外面放開才算：在面板裡選文字，拖到外面才放開，面板不會關掉
 * - 手指在外面滑動是捲頁面，不算
 * - 沒有按下就觸發的 click（鍵盤按 Enter、程式呼叫 click()）也算
 *
 * 原本用 @vueuse/core 的同名函式，整個套件只用到這一個；自己寫之後，別的專案引用組件庫時不必另外裝。
 */
export declare function onClickOutside(target: Ref<HTMLElement | null>, run: () => void): void;
