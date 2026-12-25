/**
 * v-scroll-region — 可捲動的區塊
 *
 * 一、鍵盤可及性：表格、固定寬度的圖表在窄螢幕會在自己的框裡左右捲。滑鼠和觸控可以直接捲，
 * 但鍵盤使用者必須能「聚焦」到這個框才能用方向鍵捲（WCAG 2.1.1；axe: scrollable-region-focusable）。
 *
 * 只在內容真的超出時才加上：
 * - tabindex="0"（可用 Tab 聚焦）
 * - role="group" + aria-label（報讀器聚焦時知道這是什麼）
 *   用 group 而不是 region：region 是頁面地標，幾十張表都變地標會塞滿地標清單，
 *   同一頁兩個相同元件也會變成重名地標
 * 不超出時拿掉，寬螢幕不會多一個沒用的 Tab 停靠點。作者自己寫的同名屬性不會被覆蓋。
 *
 * 二、看得出旁邊還有：手機與 macOS 平常不顯示捲軸，內容剛好切在空白處時看不出來可以捲。
 * 框上標 data-more-start / data-more-end（左邊、右邊還有沒看到的），樣式自己寫（圖表的在 styles/charts.css）。
 * 陰影要蓋在內容上面時，在框後面緊接一個寫了 data-scroll-edges 的元素（絕對定位），會自動讓開捲軸。
 * 往右捲之後還有 --scroll-surface：框背後實際看到的底色，固定在左邊的欄位要用它蓋住捲過去的內容。
 *
 * 用法：
 *   <div class="overflow-x-auto" v-scroll-region>…</div>           名稱取內部 <caption> 或第一個 aria-label
 *   <div class="overflow-x-auto" v-scroll-region="t.tableLabel">…</div>
 *   .hint  只做第二件事：裡面自己就能用鍵盤走到每個位置，不用再多一個 Tab 停靠點
 *   .pin   裡面是表格：左右捲動時第一欄固定在左邊（標 data-pin-first）；第一欄超過框的一半時不固定，不然看不到別的。
 *          有底色的列（選取、滑過）要在第一欄寫一樣的底色，不然固定的那一格會變成卡片的底色
 *
 * 聚焦外框樣式請自行加：旁邊有空位的用 focus-visible:ring-2；外面會被裁掉的，在框後面緊接一個
 * <span class="focus-cover" aria-hidden="true" />（外層要有定位）。不要用 ring-inset：
 * 它畫在內容的下面，會被有底色的列、固定的表頭、圖片蓋掉。
 */
import type { Directive } from 'vue'
import { surfaceBehind } from './surface'

interface State {
  label: string | undefined
  /** 要不要當成 Tab 停靠點 */
  focusable: boolean
  pin: boolean
  ro: ResizeObserver | null
  mo: MutationObserver | null
  /** 本指令加上的屬性（拿掉時只拿掉這些） */
  added: Set<string>
  update: () => void
  onScroll: () => void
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

/** 往右捲過的框：切換深淺色時底色要重新取 */
const scrolled = new Set<HTMLElement>()
let theme: MutationObserver | null = null
let settle: ReturnType<typeof setTimeout> | undefined
const paint = (el: HTMLElement) => el.style.setProperty('--scroll-surface', surfaceBehind(el))
const repaint = () => scrolled.forEach(paint)

function setScrolled(el: HTMLElement, on: boolean): void {
  if (on === scrolled.has(el)) return
  if (on) {
    scrolled.add(el)
    paint(el)
    if (theme || typeof MutationObserver === 'undefined') return
    theme = new MutationObserver(() => {
      repaint()
      // 卡片換底色常有過場，當下取到的是舊的顏色：走完再取一次
      clearTimeout(settle)
      settle = setTimeout(repaint, 400)
    })
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
  } else {
    scrolled.delete(el)
    el.style.removeProperty('--scroll-surface')
    if (scrolled.size) return
    theme?.disconnect()
    theme = null
    clearTimeout(settle)
  }
}

/** 左右還有沒有沒看到的內容 */
function markEdges(el: HTMLElement): void {
  const hidden = el.scrollWidth - el.clientWidth
  const start = hidden > 1 && el.scrollLeft > 1
  el.toggleAttribute('data-more-start', start)
  el.toggleAttribute('data-more-end', hidden > 1 && el.scrollLeft < hidden - 1)
  setScrolled(el, start)
  // 一直顯示捲軸的平台（Windows）：捲軸占在框的右邊與下面，陰影蓋上去會看不出是圖的還是捲軸的
  const edges = el.nextElementSibling
  if (!(edges instanceof HTMLElement) || !edges.hasAttribute('data-scroll-edges')) return
  edges.style.right = `${el.offsetWidth - el.clientWidth}px`
  edges.style.bottom = `${el.offsetHeight - el.clientHeight}px`
}

/** 表格的第一欄要不要固定；同時告訴瀏覽器聚焦捲動時要讓開多寬 */
function markPin(el: HTMLElement): void {
  const width = el.querySelector<HTMLElement>('tr > :first-child')?.offsetWidth ?? 0
  const on = width > 0 && el.scrollWidth > el.clientWidth + 1 && width <= el.clientWidth / 2
  el.toggleAttribute('data-pin-first', on)
  el.style.scrollPaddingLeft = on ? `${width}px` : ''
}

function apply(el: HTMLElement, st: State) {
  const overflowing = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
  if (overflowing) {
    if (st.focusable) {
      setAttr(el, st, 'tabindex', '0')
      const label = st.label || autoLabel(el)
      if (label) {
        setAttr(el, st, 'role', 'group')
        setAttr(el, st, 'aria-label', label)
      }
    }
    el.setAttribute('data-scroll-region', '')
  } else {
    for (const name of st.added) el.removeAttribute(name)
    st.added.clear()
    el.removeAttribute('data-scroll-region')
  }
  if (st.pin) markPin(el)
  markEdges(el)
}

export const vScrollRegion: Directive<HTMLElement, string | undefined, 'hint' | 'pin'> = {
  mounted(el, binding) {
    const st: State = {
      label: binding.value,
      focusable: !binding.modifiers.hint,
      pin: !!binding.modifiers.pin,
      ro: null,
      mo: null,
      added: new Set(),
      update: () => apply(el, st),
      onScroll: () => markEdges(el),
    }
    STATE.set(el, st)
    st.update()
    el.addEventListener('scroll', st.onScroll, { passive: true })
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
    if (st) el.removeEventListener('scroll', st.onScroll)
    st?.ro?.disconnect()
    st?.mo?.disconnect()
    setScrolled(el, false)
    STATE.delete(el)
  },
}
