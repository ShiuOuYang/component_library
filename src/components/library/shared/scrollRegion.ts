/**
 * v-scroll-region — 可捲動區塊的鍵盤可及性
 *
 * 表格、固定寬度的圖表在窄螢幕會在自己的框裡左右捲。滑鼠和觸控可以直接捲，
 * 但鍵盤使用者必須能「聚焦」到這個框才能用方向鍵捲（WCAG 2.1.1；axe: scrollable-region-focusable）。
 *
 * 只在內容真的超出時才加上：
 * - tabindex="0"（可用 Tab 聚焦）
 * - role="group" + aria-label（報讀器聚焦時知道這是什麼）
 *   用 group 而不是 region：region 是頁面地標，幾十張表都變地標會塞滿地標清單，
 *   同一頁兩個相同元件也會變成重名地標
 * 不超出時拿掉，寬螢幕不會多一個沒用的 Tab 停靠點。作者自己寫的同名屬性不會被覆蓋。
 *
 * 用法：
 *   <div class="overflow-x-auto" v-scroll-region>…</div>           名稱取內部 <caption> 或第一個 aria-label
 *   <div class="overflow-x-auto" v-scroll-region="t.tableLabel">…</div>
 *
 * 聚焦外框樣式請自行加 focus-visible:ring（元件內已加）。
 */
import type { Directive } from 'vue'

interface State {
  label: string | undefined
  ro: ResizeObserver | null
  mo: MutationObserver | null
  /** 本指令加上的屬性（拿掉時只拿掉這些） */
  added: Set<string>
  update: () => void
}

const STATE = new WeakMap<HTMLElement, State>()

/** 沒給名稱時：內部表格的 caption → 第一個有 aria-label 的元素 */
function autoLabel(el: HTMLElement): string {
  const caption = el.querySelector('caption')?.textContent?.trim()
  if (caption) return caption
  return el.querySelector('[aria-label]')?.getAttribute('aria-label')?.trim() ?? ''
}

function setAttr(el: HTMLElement, st: State, name: string, value: string) {
  if (el.hasAttribute(name) && !st.added.has(name)) return // 作者自己設定的，保留
  el.setAttribute(name, value)
  st.added.add(name)
}

function apply(el: HTMLElement, st: State) {
  const overflowing = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
  if (overflowing) {
    setAttr(el, st, 'tabindex', '0')
    const label = st.label || autoLabel(el)
    if (label) {
      setAttr(el, st, 'role', 'group')
      setAttr(el, st, 'aria-label', label)
    }
    el.setAttribute('data-scroll-region', '')
  } else {
    for (const name of st.added) el.removeAttribute(name)
    st.added.clear()
    el.removeAttribute('data-scroll-region')
  }
}

export const vScrollRegion: Directive<HTMLElement, string | undefined> = {
  mounted(el, binding) {
    const st: State = { label: binding.value, ro: null, mo: null, added: new Set(), update: () => apply(el, st) }
    STATE.set(el, st)
    st.update()
    if (typeof ResizeObserver !== 'undefined') {
      st.ro = new ResizeObserver(st.update)
      st.ro.observe(el)
      for (const child of Array.from(el.children)) st.ro.observe(child)
    }
    // 內容換掉（例如切換視圖、資料載入）時重新量
    if (typeof MutationObserver !== 'undefined') {
      st.mo = new MutationObserver(() => {
        if (st.ro) for (const child of Array.from(el.children)) st.ro.observe(child)
        st.update()
      })
      st.mo.observe(el, { childList: true })
    }
  },
  updated(el, binding) {
    const st = STATE.get(el)
    if (!st) return
    if (binding.value !== st.label) {
      st.label = binding.value
      if (st.added.has('aria-label')) {
        el.removeAttribute('aria-label')
        st.added.delete('aria-label')
      }
    }
    st.update()
  },
  beforeUnmount(el) {
    const st = STATE.get(el)
    st?.ro?.disconnect()
    st?.mo?.disconnect()
    STATE.delete(el)
  },
}
