import { computed, getCurrentScope, onScopeDispose, readonly, ref, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import { useFullscreen, useWakeLock } from './useFullscreen'

/**
 * useKioskMode — 現場平板模式
 *
 * 工站平板、報工機、看板電視：開機後就停在同一個畫面，作業員不該（也不小心）跳出去。
 * - 全螢幕 + 螢幕常亮（Screen Wake Lock）
 * - 擋掉瀏覽器「上一頁」（手勢、實體返回鍵、Alt+←）：留在原頁並通知 onBlocked('back')
 * - 擋掉長按 / 右鍵選單、雙指縮放與 Ctrl + 滾輪 / Ctrl + +/- 縮放、F5 / Ctrl+R 重新整理、長按選取文字
 * - 關掉分頁或重新整理時跳出瀏覽器的確認
 *
 * enter() 要在使用者操作（點擊、按鍵）當下呼叫，瀏覽器才允許全螢幕；之後使用者按 Esc 離開全螢幕時，
 * 模式仍然開著，`fullscreenLost` 會變成 true，畫面上要給一個「回到全螢幕」的按鈕（ChptKioskMode 會處理）。
 *
 * 瀏覽器本身的限制擋不掉：Home 鍵、切換 App、通知列、Ctrl+W 關分頁。要完全鎖住請搭配作業系統的
 * 「引導式存取」（iPad）、「螢幕固定」（Android）或 Chrome 的 kiosk 啟動參數。
 */

export type KioskBlock = 'back' | 'contextMenu' | 'zoom' | 'reload'

export interface UseKioskModeOptions {
  /** 進入時全螢幕，預設 true */
  fullscreen?: MaybeRefOrGetter<boolean>
  /** 螢幕常亮，預設 true */
  keepAwake?: MaybeRefOrGetter<boolean>
  /** 擋上一頁，預設 true */
  blockBack?: MaybeRefOrGetter<boolean>
  /** 擋長按 / 右鍵選單，預設 true */
  blockContextMenu?: MaybeRefOrGetter<boolean>
  /** 擋縮放，預設 true */
  blockZoom?: MaybeRefOrGetter<boolean>
  /** 擋 F5 / Ctrl+R，並在關閉、重新整理時要求確認，預設 true */
  blockReload?: MaybeRefOrGetter<boolean>
  /** 不能長按選取文字（輸入框不受影響），預設 true */
  blockSelection?: MaybeRefOrGetter<boolean>
  /** 擋下了某個操作 */
  onBlocked?: (kind: KioskBlock) => void
}

export interface UseKioskModeReturn {
  /** 平板模式開著 */
  active: Readonly<Ref<boolean>>
  /** 全螢幕中 */
  isFullscreen: Readonly<Ref<boolean>>
  /** 應該全螢幕（fullscreen 開著、瀏覽器支援）卻不是：要顯示「回到全螢幕」 */
  fullscreenLost: Readonly<Ref<boolean>>
  /** 螢幕常亮中 */
  awake: Readonly<Ref<boolean>>
  /** 瀏覽器能全螢幕（iPhone 不行） */
  fullscreenSupported: boolean
  /** 進入（要在使用者操作當下呼叫）；回傳是否成功全螢幕（沒有要全螢幕時為 true） */
  enter: () => Promise<boolean>
  /** 回到全螢幕（要在使用者操作當下呼叫） */
  resumeFullscreen: () => Promise<boolean>
  /** 離開 */
  exit: () => Promise<void>
}

const KIOSK_STATE = '__chptKiosk'
const ZOOM_KEYS = new Set(['+', '-', '=', '_', '0'])

const SELECT_ATTR = 'data-chpt-kiosk-noselect'
const STYLE_ID = 'chpt-kiosk-style'

/** 不能選取文字；輸入框要另外開回來（iOS Safari 繼承 user-select: none 時輸入框會打不了字） */
function ensureSelectionStyle(): void {
  if (document.getElementById(STYLE_ID)) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent =
    `html[${SELECT_ATTR}]{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}` +
    `html[${SELECT_ATTR}] :is(input,textarea,[contenteditable]:not([contenteditable="false"])){-webkit-user-select:text;user-select:text}`
  document.head.appendChild(style)
}

const on = (value: MaybeRefOrGetter<boolean> | undefined): boolean => toValue(value) ?? true

export function useKioskMode(options: UseKioskModeOptions = {}): UseKioskModeReturn {
  const active = ref(false)
  const fs = useFullscreen()
  const wake = useWakeLock()
  let pushedState = false

  const block = (kind: KioskBlock): void => options.onBlocked?.(kind)

  // ---- 事件處理（只在 active 時掛上）
  const onPopState = (): void => {
    if (!active.value || !on(options.blockBack)) return
    history.pushState({ ...(history.state ?? {}), [KIOSK_STATE]: true }, '')
    block('back')
  }
  const onContextMenu = (e: Event): void => {
    if (!on(options.blockContextMenu)) return
    e.preventDefault()
    block('contextMenu')
  }
  const onWheel = (e: WheelEvent): void => {
    if (!e.ctrlKey || !on(options.blockZoom)) return
    e.preventDefault()
    block('zoom')
  }
  const onTouchMove = (e: TouchEvent): void => {
    if (e.touches.length < 2 || !on(options.blockZoom)) return
    e.preventDefault()
    block('zoom')
  }
  const onGesture = (e: Event): void => {
    if (!on(options.blockZoom)) return
    e.preventDefault()
    block('zoom')
  }
  const onKeydown = (e: KeyboardEvent): void => {
    const mod = e.ctrlKey || e.metaKey
    if (on(options.blockZoom) && mod && ZOOM_KEYS.has(e.key)) {
      e.preventDefault()
      block('zoom')
      return
    }
    if (on(options.blockReload) && (e.key === 'F5' || (mod && e.key.toLowerCase() === 'r'))) {
      e.preventDefault()
      block('reload')
      return
    }
    if (on(options.blockBack) && e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault()
      block('back')
    }
  }
  const onBeforeUnload = (e: BeforeUnloadEvent): void => {
    if (!on(options.blockReload)) return
    e.preventDefault()
    e.returnValue = ''
  }

  const passiveFalse = { passive: false } as const
  function bind(add: boolean): void {
    const m = add ? 'addEventListener' : 'removeEventListener'
    window[m]('popstate', onPopState)
    window[m]('beforeunload', onBeforeUnload)
    document[m]('contextmenu', onContextMenu)
    document[m]('wheel', onWheel as EventListener, passiveFalse)
    document[m]('touchmove', onTouchMove as EventListener, passiveFalse)
    document[m]('gesturestart', onGesture, passiveFalse)
    document[m]('keydown', onKeydown as EventListener, true)
  }

  function lockSelection(lock: boolean): void {
    const root = document.documentElement
    if (lock) {
      ensureSelectionStyle()
      root.setAttribute(SELECT_ATTR, '')
    } else root.removeAttribute(SELECT_ATTR)
  }

  async function resumeFullscreen(): Promise<boolean> {
    if (!active.value || !on(options.fullscreen) || !fs.isSupported) return true
    return fs.enter()
  }

  async function enter(): Promise<boolean> {
    if (typeof window === 'undefined') return false
    if (!active.value) {
      active.value = true
      bind(true)
      if (on(options.blockBack)) {
        history.pushState({ ...(history.state ?? {}), [KIOSK_STATE]: true }, '')
        pushedState = true
      }
      if (on(options.blockSelection)) lockSelection(true)
    }
    // 全螢幕要在使用者操作當下先要（wake lock 是非同步的，放後面）
    const full = await resumeFullscreen()
    if (on(options.keepAwake)) void wake.request()
    return full
  }

  async function exit(): Promise<void> {
    if (!active.value) return
    active.value = false
    bind(false)
    lockSelection(false)
    if (pushedState) {
      pushedState = false
      // 拿掉自己加的那一筆歷史（listener 已經移除，不會再被擋）
      if ((history.state as Record<string, unknown> | null)?.[KIOSK_STATE]) history.back()
    }
    await wake.release()
    if (fs.isFullscreen.value) await fs.exit()
  }

  const fullscreenLost = computed(() => active.value && on(options.fullscreen) && fs.isSupported && !fs.isFullscreen.value)

  if (getCurrentScope()) onScopeDispose(() => void exit())

  return {
    active: readonly(active),
    isFullscreen: fs.isFullscreen,
    fullscreenLost,
    awake: wake.active,
    fullscreenSupported: fs.isSupported,
    enter,
    resumeFullscreen,
    exit,
  }
}
