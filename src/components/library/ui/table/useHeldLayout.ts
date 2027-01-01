import { nextTick, onBeforeUnmount, shallowRef } from 'vue'
import { holdPlace } from '../../shared/useSteadyPlace'

/**
 * useHeldLayout — 篩選面板開著時，表格的欄寬、高度、上面那一排條件先不變
 *
 * 勾了一項之後列變少，欄寬會重新分配、頁面會變短，按鈕跑掉，面板也跟著跑：接著要勾的就不在手指底下了。
 *
 * 🔧 收起來也不能馬上恢復：開著的時候按別欄的篩選鈕，按下去焦點離開、面板就先收了。
 *    這時候版面一動，放開時已經不在剛剛按的那顆按鈕上，瀏覽器不會送出 click，那一欄打不開
 */

export interface HeldLayout {
  /** 哪一欄的面板 */
  key: string
  /** 每一欄多寬：前面的勾選、展開欄，接著是資料欄 */
  widths: number[]
  height: number
  /** 上面那一排條件多高 */
  chips: number
}

const PRESSES = ['pointerdown', 'pointerup', 'pointercancel'] as const

export function useHeldLayout(parts: {
  head: () => HTMLElement | null
  box: () => HTMLElement | null
  chips: () => HTMLElement | null
}) {
  const held = shallowRef<HeldLayout | null>(null)
  /** 滑鼠、手指按著還沒放開 */
  let pressing = false
  /** 等放開才恢復 */
  let waiting = false

  function onPress(event: Event): void {
    pressing = event.type === 'pointerdown'
    if (!pressing && waiting) release()
  }
  const listen = (): void => PRESSES.forEach((name) => window.addEventListener(name, onPress, true))
  const unlisten = (): void => PRESSES.forEach((name) => window.removeEventListener(name, onPress, true))

  /** 放開之後才輪到 click，再下一輪才恢復；那時候又打開了別欄的就不用 */
  function release(): void {
    waiting = pressing
    if (pressing) return
    const now = held.value
    setTimeout(() => {
      if (!now || held.value !== now) return
      // 上面多出一排條件時，表格留在原位：接著要按的還在同一個地方
      const settle = holdPlace(parts.box())
      drop()
      void nextTick(settle)
    })
  }

  /** 馬上恢復 */
  function drop(): void {
    held.value = null
    waiting = false
    pressing = false
    unlisten()
  }

  /** 面板打開、收起來 */
  function hold(key: string, open: boolean): void {
    if (!open) {
      if (held.value?.key === key) release()
      return
    }
    const head = parts.head()
    const leads = [...(head?.querySelectorAll('[data-lead]') ?? [])]
    const leaves = [...(head?.querySelectorAll<HTMLElement>('[data-leaf]') ?? [])].sort((a, b) => Number(a.dataset.leaf) - Number(b.dataset.leaf))
    waiting = false
    held.value = {
      key,
      widths: [...leads, ...leaves].map((el) => el.getBoundingClientRect().width),
      height: parts.box()?.offsetHeight ?? 0,
      chips: parts.chips()?.offsetHeight ?? 0,
    }
    listen()
  }

  onBeforeUnmount(unlisten)
  return { held, hold, drop }
}
