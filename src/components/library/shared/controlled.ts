/**
 * v-controlled — 原生的勾選框、單選、下拉、拉桿、取色照畫面上的值：外面沒收下就改回來
 *
 * 這幾種一按，瀏覽器自己先勾起來、換成新選的那一個，才通知我們。外面沒收下（跳出確認視窗按了取消、伺服器說不行）時
 * 值沒變、不會重畫，畫面就停在新選的那一個：看起來改了，其實沒有。單選與下拉再選同一個，瀏覽器覺得沒變、不再通知，
 * 怎麼按都沒反應；勾選框要按兩次。
 *
 * 處理完、畫面更新之後，跟這次綁的 :checked／:value 不一樣就改回去；晚一點才收下的，收下時再換過去。
 *
 * 用法：<input type="checkbox" :checked="on" v-controlled @change="…">、<select :value="picked" v-controlled @change="…">
 * （用 v-model 綁元件自己的變數不需要，一定收得下。tests/shared/controlledRules.spec.ts 會檢查）
 *
 * ⚠️ 監聽要掛在元件自己的 @change 後面（beforeMount，不能在 created）：真的有人按的時候，瀏覽器在「每一個」監聽函式之間
 *    都會先跑完排隊的工作。掛在前面的話，還沒輪到 @change 就先改回去了，選了等於沒選。
 *    程式送的 dispatchEvent 是一次跑完所有監聽，這種錯測不出來（要用 tests/shared/realEvent.ts）
 */
import { nextTick, type ObjectDirective, type VNode } from 'vue'

type Control = HTMLInputElement | HTMLSelectElement

/** 最近一次畫的 */
const DRAWN = new WeakMap<Control, VNode>()

const isTick = (el: Control): el is HTMLInputElement => el.type === 'checkbox' || el.type === 'radio'

function restore(el: Control): void {
  const drawn = DRAWN.get(el)?.props
  if (!drawn) return
  if (isTick(el)) {
    el.checked = !!drawn.checked
    // 「全選」只勾了一部分時中間是一條橫線，一按瀏覽器就把它拿掉
    if ('indeterminate' in drawn) el.indeterminate = !!drawn.indeterminate
  } else if (el.value !== String(drawn.value ?? '')) el.value = String(drawn.value ?? '')
}

/** 單選：選了一個，瀏覽器會把同一組原本那個取消，要一起改回來 */
function groupOf(el: Control): Control[] {
  if (el.type !== 'radio' || !el.name) return [el]
  return Array.from(el.ownerDocument.getElementsByName(el.name)) as Control[]
}

export const vControlled: ObjectDirective<Control> = {
  beforeMount(el, _, vnode) {
    DRAWN.set(el, vnode)
    el.addEventListener('change', () => void nextTick(() => groupOf(el).forEach(restore)))
  },
  updated(el, _, vnode) {
    DRAWN.set(el, vnode)
  },
}
