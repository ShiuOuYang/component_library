/**
 * v-stay-in-view — 用 CSS 定位的浮出面板，打開後左右不超出畫面，也不被螢幕鍵盤蓋住
 *
 * 下拉選單、確認泡泡、階層選單都是 `absolute` 跟著觸發的按鈕（靠左、靠右、置中）。按鈕靠近螢幕邊緣時
 * 面板有一截在畫面外：看不到、點不到，超出右邊的還會把整頁撐寬。打開後量一次，超出多少就往回移多少。
 *
 * - 用 CSS 的 `translate` 屬性移動，跟面板自己的 `transform`（置中、開關動畫）不衝突
 * - 比畫面還寬時靠左，看得到開頭
 * - 內容變寬（階層選單多一欄）、轉螢幕方向時重新量；`v-show` 的面板寫在 `v-show` 後面
 * - 手機打字時鍵盤蓋住清單：捲上來，輸入框也留著。只在鍵盤打開、清單變高時捲，不跟使用者搶
 * @internal
 */
import type { Directive } from 'vue'
import { bringAboveKeyboard, keepAboveKeyboard } from './visibleArea'

/** 移回來之後離畫面邊緣多遠（px） */
const GAP = 8

/** 左右超出畫面時要移多少（px）；沒有超出就是 0 */
export function shiftIntoView(left: number, right: number, view: number, gap = GAP): number {
  const shift = right > view ? view - gap - right : 0
  return left + shift < 0 ? gap - left : shift
}

interface Kept {
  shift: number
  stop: () => void
}
const panels = new WeakMap<HTMLElement, Kept>()

function fit(el: HTMLElement): void {
  const kept = panels.get(el)
  const width = el.offsetWidth
  if (!kept || !width) return
  // 開啟動畫會先縮小一點（scale-95）：中心不變，寬度用 offsetWidth 才是最後的大小
  const { left, right } = el.getBoundingClientRect()
  const middle = (left + right) / 2 - kept.shift
  const shift = Math.round(shiftIntoView(middle - width / 2, middle + width / 2, document.documentElement.clientWidth))
  if (shift === kept.shift) return
  kept.shift = shift
  el.style.setProperty('translate', shift ? `${shift}px` : null)
}

export const vStayInView: Directive<HTMLElement> = {
  mounted(el) {
    const refit = () => fit(el)
    const resized = () => {
      fit(el)
      bringAboveKeyboard(el)
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resized)
    observer?.observe(el)
    window.addEventListener('resize', refit)
    const unwatch = keepAboveKeyboard(el)
    panels.set(el, {
      shift: 0,
      stop: () => {
        observer?.disconnect()
        window.removeEventListener('resize', refit)
        unwatch()
      },
    })
    fit(el)
  },
  updated: fit,
  beforeUnmount(el) {
    panels.get(el)?.stop()
    panels.delete(el)
  },
}
