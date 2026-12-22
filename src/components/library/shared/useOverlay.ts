import { nextTick, onBeforeUnmount, ref, watch, type Ref } from 'vue'

/**
 * useOverlay — 浮層（Modal / Drawer / Popconfirm）共用的無障礙行為
 *
 * 集中處理四件原本各元件各自為政、或根本沒做的事：
 *
 * 1. **Escape 一次只關一層**
 *    原本每個 Modal 實例各自綁 document 的 keydown，開三個視窗按一次 Escape
 *    會三個一起關。改為一個堆疊，只有最上層會關。
 *    浮層裡的控制項先用：展開的下拉選單、編輯中的格子、圖表的選取，按 Escape 先收掉它們，
 *    沒有人用掉才關浮層。控制項用 preventDefault() 或 stopPropagation() 表示「這次我用掉了」。
 *
 * 2. **焦點陷阱**
 *    Tab / Shift+Tab 只在浮層內循環，不會跑到背後的頁面。
 *
 * 3. **焦點歸還**
 *    開啟前記住觸發的元素，關閉後把焦點還回去 —— 否則鍵盤使用者關掉視窗後
 *    焦點會掉回 <body>，得從頭 Tab 一次。
 *
 * 4. **背景捲動鎖**
 *    以引用計數處理巢狀浮層，最後一個關閉時才還原，並補上捲軸寬度避免版面跳動。
 *
 * 初始焦點的順序：內容裡標了 autofocus / data-autofocus 的元素 → options.initialFocus →
 * 標了 data-overlay-body 的區塊（內容、頁尾）裡第一個可聚焦元素 → 整個浮層第一個可聚焦元素 → 浮層本身。
 * 有 data-overlay-body 時，表單對話框會直接聚焦第一個欄位，而不是標題列的關閉鈕。
 *
 * 用法：
 * ```ts
 * const panelRef = useTemplateRef<HTMLElement>('panel')
 * useOverlay(() => props.modelValue, panelRef, {
 *   onEscape: () => handleClose(),
 *   closeOnEscape: () => props.closable,
 * })
 * ```
 */

export interface UseOverlayOptions {
  /** 按下 Escape、裡面沒有控制項用掉、且本浮層位於最上層時呼叫 */
  onEscape?: () => void
  /** 是否允許 Escape 關閉（每次按鍵即時求值） */
  closeOnEscape?: () => boolean
  /** 是否鎖住背景捲動 */
  lockScroll?: boolean
  /** Tab / Shift+Tab 是否困在浮層內 */
  trapFocus?: boolean
  /**
   * 開啟時把焦點移進浮層、關閉時還回觸發元素。
   * 預設跟 trapFocus 相同；非模態的浮層（例如沒有遮罩的工作視窗）設 true + trapFocus: false
   */
  moveFocus?: boolean
  /** 開啟後要自動聚焦的元素；未提供則聚焦浮層內第一個可聚焦元素 */
  initialFocus?: () => HTMLElement | null | undefined
}

interface OverlayEntry {
  id: number
  options: UseOverlayOptions
  container: Ref<HTMLElement | null | undefined>
}

const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined'

// ===== 全域浮層堆疊（後進者在頂端）=====
const stack: OverlayEntry[] = []
let idCounter = 0
let keydownBound = false

// ===== 背景捲動鎖（引用計數）=====
let scrollLockCount = 0
let previousBodyOverflow = ''
let previousBodyPaddingRight = ''

/** 可聚焦元素選擇器；排除 disabled、tabindex="-1" 與隱藏的 input */
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/**
 * 元素是否對使用者可見。
 *
 * 不用 offsetWidth / offsetHeight 判斷：那是從「排版結果」反推可見性，
 * 在沒有排版引擎的環境（jsdom、SSR hydration 前、尚未 layout 的容器）
 * 所有元素都會被當成不可見，焦點陷阱於是靜默失效。
 * 改為直接檢查造成隱藏的原因，並往上檢查祖先的 display: none。
 * 附帶好處：Tab 的處理路徑不再需要讀取會觸發 reflow 的 offset* 屬性。
 */
function isVisible(el: HTMLElement, container: HTMLElement): boolean {
  let node: HTMLElement | null = el
  while (node) {
    if (node.hidden) return false
    if (node.getAttribute('aria-hidden') === 'true') return false

    const style = window.getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') return false

    if (node === container) break
    node = node.parentElement
  }
  return true
}

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) =>
    isVisible(el, container)
  )
}

/** 開啟時要聚焦的元素（順序見檔頭說明） */
function initialTarget(container: HTMLElement | null | undefined, options: UseOverlayOptions): HTMLElement | null | undefined {
  if (!container) return container
  const auto = container.querySelector<HTMLElement>('[autofocus], [data-autofocus]')
  if (auto && isVisible(auto, container)) return auto
  const custom = options.initialFocus?.()
  if (custom) return custom
  for (const region of container.querySelectorAll<HTMLElement>('[data-overlay-body]')) {
    const first = getFocusable(region)[0]
    if (first) return first
  }
  return getFocusable(container)[0] ?? container
}

function lockScroll(): void {
  if (!isBrowser) return
  scrollLockCount += 1
  if (scrollLockCount > 1) return

  previousBodyOverflow = document.body.style.overflow
  previousBodyPaddingRight = document.body.style.paddingRight

  // 補上捲軸佔用的寬度，避免鎖定瞬間版面往右跳
  const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
  if (scrollbarWidth > 0) {
    const current = parseFloat(window.getComputedStyle(document.body).paddingRight) || 0
    document.body.style.paddingRight = `${current + scrollbarWidth}px`
  }
  document.body.style.overflow = 'hidden'
}

function unlockScroll(): void {
  if (!isBrowser || scrollLockCount === 0) return
  scrollLockCount -= 1
  if (scrollLockCount > 0) return

  document.body.style.overflow = previousBodyOverflow
  document.body.style.paddingRight = previousBodyPaddingRight
}

/** 沒有人用掉的 Escape；輸入法選字中的 Escape 是取消選字，不算 */
function isUnusedEscape(event: KeyboardEvent): boolean {
  return event.key === 'Escape' && !event.defaultPrevented && !event.isComposing && event.keyCode !== 229
}

/** 關掉一層；背景頁面的監聽器（例如清除勾選）不該再收到同一次按鍵 */
function escapeFrom(entry: OverlayEntry | undefined, event: KeyboardEvent): void {
  if (!entry) return
  if (entry.options.closeOnEscape?.() === false) {
    // 不能用 Escape 關的對話框：頁面被它蓋住，一樣不該有反應。沒有遮罩的視窗則讓頁面照常處理
    if (entry.options.trapFocus !== false) event.stopPropagation()
    return
  }
  event.preventDefault()
  event.stopPropagation()
  entry.options.onEscape?.()
}

/** 焦點停在某個控制項上（不是掉到 body）：它可能要先用這次按鍵 */
function onControl(target: EventTarget | null): boolean {
  return target instanceof Element && target !== document.body && target !== document.documentElement
}

/** 上面還有會困住焦點的浮層：焦點不該在這一層，按鍵歸最上層 */
function isCovered(entry: OverlayEntry): boolean {
  return stack.slice(stack.indexOf(entry) + 1).some((above) => above.options.trapFocus !== false)
}

/** 焦點在浮層外（傳送到別處的選單、背景頁面）的 Escape，一路沒有人用掉才會到這裡 */
function handleOutsideEscape(event: KeyboardEvent): void {
  if (isUnusedEscape(event)) escapeFrom(stack[stack.length - 1], event)
}

function handleGlobalKeydown(event: KeyboardEvent): void {
  const top = stack[stack.length - 1]
  if (!top) return

  if (event.key === 'Escape') {
    // 焦點在控制項上時先放行，等它處理完再由浮層的監聽器接手（見 useOverlay 裡的 onContainerKeydown）
    if (isUnusedEscape(event) && !onControl(event.target)) escapeFrom(top, event)
    return
  }

  if (event.key !== 'Tab' || top.options.trapFocus === false) return

  const container = top.container.value
  if (!container) return

  const focusable = getFocusable(container)
  if (focusable.length === 0) {
    // 浮層內沒有任何可聚焦元素：把焦點留在容器上，不要讓它跑到背景
    event.preventDefault()
    return
  }

  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  const active = document.activeElement as HTMLElement | null

  // 焦點跑到浮層外（例如其他程式呼叫了 .focus()）時，Tab / Shift+Tab 都把它拉回來
  const outside = !container.contains(active)
  if (event.shiftKey && (active === first || outside)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (active === last || outside)) {
    event.preventDefault()
    first.focus()
  }
}

function ensureKeydownBound(): void {
  if (!isBrowser || keydownBound) return
  // capture 階段：Tab 要在瀏覽器移動焦點之前處理
  document.addEventListener('keydown', handleGlobalKeydown, true)
  document.addEventListener('keydown', handleOutsideEscape)
  keydownBound = true
}

/** 浮層全部關閉後解除監聽；下次開啟時 ensureKeydownBound 會重新綁定 */
function unbindKeydownIfIdle(): void {
  if (!isBrowser || !keydownBound || stack.length > 0) return
  document.removeEventListener('keydown', handleGlobalKeydown, true)
  document.removeEventListener('keydown', handleOutsideEscape)
  keydownBound = false
}

export function useOverlay(
  isOpen: () => boolean,
  container: Ref<HTMLElement | null | undefined>,
  options: UseOverlayOptions = {}
): void {
  const entry: OverlayEntry = { id: ++idCounter, options, container }
  const isActive = ref(false)
  let previouslyFocused: HTMLElement | null = null
  const moveFocus = () => options.moveFocus ?? options.trapFocus !== false

  function activate(): void {
    if (!isBrowser || isActive.value) return
    isActive.value = true

    ensureKeydownBound()
    stack.push(entry)

    if (options.lockScroll !== false) lockScroll()

    if (moveFocus()) {
      previouslyFocused = document.activeElement as HTMLElement | null
      // 等浮層內容實際掛上 DOM 之後再聚焦
      nextTick(() => initialTarget(container.value, options)?.focus?.())
    }
  }

  function deactivate(): void {
    if (!isBrowser || !isActive.value) return
    isActive.value = false

    const index = stack.indexOf(entry)
    if (index !== -1) stack.splice(index, 1)
    unbindKeydownIfIdle()

    if (options.lockScroll !== false) unlockScroll()

    // 焦點還在浮層裡（或掉到 body）才還回去：使用者若已經點到別處，不要把焦點搶回來
    const active = document.activeElement
    const stillInside = !active || active === document.body || !!container.value?.contains(active)
    if (moveFocus() && previouslyFocused?.isConnected && stillInside) {
      previouslyFocused.focus()
    }
    previouslyFocused = null
  }

  /** 浮層裡的 Escape 冒泡到最外面：裡面的控制項都沒用掉，才輪到這一層 */
  function onContainerKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || isCovered(entry)) return
    if (isUnusedEscape(event)) escapeFrom(entry, event)
    else event.stopPropagation() // 裡面用掉了：外層的浮層與背景頁面都不必再處理
  }

  watch(isOpen, (open) => (open ? activate() : deactivate()), { immediate: true })
  watch(
    [isActive, container],
    ([active, el], _, onCleanup) => {
      if (!active || !el) return
      el.addEventListener('keydown', onContainerKeydown)
      onCleanup(() => el.removeEventListener('keydown', onContainerKeydown))
    },
    { immediate: true, flush: 'post' }
  )

  onBeforeUnmount(deactivate)
}

export default useOverlay
