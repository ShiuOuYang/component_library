/**
 * useSteadyPlace — 點選之後上面冒出東西，手指底下的內容不移位
 *
 * 選取一項之後，上方才出現工具列、「已選 N 筆」、最近使用。版面窄的時候它們自己佔一行，底下整塊往下推：
 * 接著要點的第二項不在原來的地方，連點兩下的第二下也點到別的東西。
 * 這裡在按下的時候先量位置，畫面更新後移了多少就把捲動補回多少（上面的內容往上長）。
 * 內容比畫面短、沒得捲的時候補不了；整天按同一顆按鈕的元件（碼錶、計數）要直接把那一行的位置留著。
 * @internal
 */
import { watch, type WatchSource } from 'vue'

/** 往下捲 distance：由內往外，捲得動的先捲，剩下的再給外面那一層 */
function scrollAround(el: Element, distance: number): void {
  let rest = distance
  for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) {
    const { overflowY, position } = getComputedStyle(node)
    if (node !== el && /auto|scroll|overlay/.test(overflowY)) {
      const before = node.scrollTop
      node.scrollTo({ top: before + rest, behavior: 'instant' })
      rest -= node.scrollTop - before
      if (Math.abs(rest) < 1) return
    }
    // 對話框、抽屜：外面的頁面跟它無關
    if (position === 'fixed') return
  }
  window.scrollBy({ top: rest, behavior: 'instant' })
}

/** 記下 el 現在的位置；畫面更新後（nextTick）呼叫回傳的函式，移了多少就捲回多少 */
export function holdPlace(el: Element | null | undefined): () => void {
  const from = el?.getBoundingClientRect()
  return () => {
    // 原本就沒顯示（v-show、收合的分頁）的不算
    if (!el?.isConnected || !from || !(from.width || from.height)) return
    const moved = el.getBoundingClientRect().top - from.top
    if (Math.abs(moved) >= 1) scrollAround(el, moved)
  }
}

const PRESSES = ['pointerdown', 'click', 'keydown'] as const

/**
 * @param target 要留在原位的那一塊（圖、表格本體）。只有在它裡面按的才補：從別處清除選取時，正在看的是別處
 * @param source 變了之後上面可能多一行的狀態（選取、已選筆數）
 */
export function useSteadyPlace(target: () => HTMLElement | null | undefined, source: WatchSource): void {
  let settle: (() => void) | null = null
  // 在各個處理函式之前先量（capture）：父層跟著 v-model 冒出來的工具列也算在內
  const press = () => {
    settle = holdPlace(target())
    // 只管這一次按下馬上造成的改變；晚一點才到的（等伺服器）可能已經捲到別處了
    setTimeout(() => (settle = null))
  }
  watch(
    target,
    (el, _, onCleanup) => {
      if (!el) return
      PRESSES.forEach((name) => el.addEventListener(name, press, { capture: true, passive: true }))
      onCleanup(() => PRESSES.forEach((name) => el.removeEventListener(name, press, { capture: true })))
    },
    { immediate: true, flush: 'post' },
  )
  watch(source, () => settle?.(), { flush: 'post' })
}
