/**
 * useRangeCheck — 勾選清單按住 Shift 勾，從上一次勾的到這一個一起改
 *
 * 規則跟 useSelection 的勾選清單一樣：中間的都改成跟上一次勾的那個一樣，起點不變，可以接著加長範圍；
 * 整段本來就都是那樣的，當成只按了這一個。選了哪些由元件自己記，這裡只回答「這一次要改哪幾個」：
 *
 * ```ts
 * const range = useRangeCheck(() => shownKeys.value)
 * // <ul v-bind="range.bind"> … <label><input type="checkbox" @change="toggle(key)" /></label>
 * const { keys, on } = range.pick(key, (k) => picked.has(k))
 * ```
 *
 * 選項可以是勾選框、`aria-pressed` 的按鈕，或樹的一列（role="treeitem"）。
 */
export interface RangeChange<K> {
  /** 這次要改的，照畫面上的順序 */
  keys: readonly K[]
  /** 勾起來還是取消 */
  on: boolean
}

const AREA = 'data-range-check'
/** 按到的是誰：標籤裡、列裡另外放的按鈕、連結照常是它們自己的 */
const PRESSABLE = 'label, input, button, a, select, textarea, [role="treeitem"]'

/** 按到的是這份清單的哪個選項：直接按它，或按包著它的標籤 */
function optionAt({ target, currentTarget }: Event): HTMLElement | null {
  const hit = target instanceof Element ? target.closest<HTMLElement>(PRESSABLE) : null
  const option = hit instanceof HTMLLabelElement ? hit.control : hit
  // 展開的明細裡還有一份清單時，由裡面那份自己管
  if (!option || option.closest(`[${AREA}]`) !== currentTarget) return null
  return option.matches('input[type="checkbox"], button[aria-pressed], [role="treeitem"]') ? option : null
}

/** @param order 可以勾的，照畫面上的順序 */
export function useRangeCheck<K>(order: () => readonly K[]) {
  /** 上一次勾的那個，和它勾完的樣子。之後在別的地方被改掉（清除、全選後取消）就不當起點了 */
  let anchor: { key: K; on: boolean } | null = null
  let shift = false
  /** 用鍵盤按的時候按著 Shift：Firefox 由鍵盤送出的 click 不帶 */
  let keyShift = false
  /** 正在替標籤按勾選框 */
  let relaying = false

  /** 綁在清單外層：change 事件不帶按著哪些鍵，按下去的時候先記住 */
  const bind = {
    [AREA]: '',
    onMousedown(event: MouseEvent): void {
      const option = event.shiftKey ? optionAt(event) : null
      if (!option) return
      // 按著 Shift 點，瀏覽器會把上次點的地方到這裡的文字都選起來
      event.preventDefault()
      option.focus({ preventScroll: true })
    },
    onKeydownCapture(event: KeyboardEvent): void {
      if ((event.key === ' ' || event.key === 'Enter') && optionAt(event)) keyShift = event.shiftKey
    },
    onClickCapture(event: MouseEvent): void {
      const option = relaying ? null : optionAt(event)
      if (!option) return
      shift = event.shiftKey || (event.detail === 0 && keyShift)
      if (!shift || !(option instanceof HTMLInputElement) || event.target === option) return
      // Firefox 按著 Shift 點標籤不會勾：自己按那個勾選框
      event.preventDefault()
      relaying = true
      option.click()
      relaying = false
    },
  }

  /**
   * 這一次勾了 key：要改哪幾個、勾還是取消
   * @param through 是不是按著 Shift；自己處理點擊、按鍵的才要給
   */
  function pick(key: K, isOn: (key: K) => boolean, through = shift): RangeChange<K> {
    shift = keyShift = false
    if (through && anchor && anchor.key !== key && isOn(anchor.key) === anchor.on) {
      const { on } = anchor
      const all = order()
      const [from, to] = [all.indexOf(anchor.key), all.indexOf(key)]
      const keys = from < 0 || to < 0 ? [] : all.slice(Math.min(from, to), Math.max(from, to) + 1)
      if (keys.some((k) => isOn(k) !== on)) return { keys, on }
    }
    anchor = { key, on: !isOn(key) }
    return { keys: [key], on: anchor.on }
  }

  return { bind, pick }
}
