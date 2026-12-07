import { computed, getCurrentScope, onScopeDispose, ref, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

/**
 * useFullscreen / useWakeLock — 全螢幕與螢幕常亮
 *
 * 產線看板、安東燈號、儀表板常常掛在電視上全螢幕播放：
 * - useFullscreen(target)：讓指定元素（不給時整頁）全螢幕；使用者按 Esc 離開時狀態會跟著更新
 * - keepAwake：全螢幕期間保持螢幕常亮（Screen Wake Lock），離開全螢幕就釋放
 * - useWakeLock()：單獨使用；切到別的分頁時瀏覽器會自動釋放，回來時自動再要一次
 *
 * 舊版 Safari 用 webkit 前綴；iPhone 不支援元素全螢幕（isSupported 為 false，自己的按鈕記得藏起來）。
 */

type FullscreenElementLike = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void }
type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
  webkitFullscreenEnabled?: boolean
}

const doc = (): FullscreenDocument | undefined => (typeof document !== 'undefined' ? (document as FullscreenDocument) : undefined)

/** 目前全螢幕的元素（沒有時 null） */
export function getFullscreenElement(): Element | null {
  const d = doc()
  return d ? (d.fullscreenElement ?? d.webkitFullscreenElement ?? null) : null
}

/** 這個瀏覽器能不能讓元素全螢幕 */
export function isFullscreenSupported(): boolean {
  const d = doc()
  if (!d) return false
  const el = d.documentElement as FullscreenElementLike
  const enabled = d.fullscreenEnabled ?? d.webkitFullscreenEnabled ?? true
  return Boolean(enabled && (el.requestFullscreen || el.webkitRequestFullscreen))
}

// ---------------------------------------------------------------- wake lock

type WakeLockSentinelLike = WakeLockSentinel

const wakeLockApi = (): WakeLock | undefined =>
  typeof navigator !== 'undefined' ? (navigator as Partial<Navigator>).wakeLock : undefined

export interface UseWakeLockReturn {
  /** 瀏覽器支援 Screen Wake Lock（需要 https） */
  isSupported: boolean
  /** 目前持有（螢幕不會自動關閉） */
  active: Readonly<Ref<boolean>>
  /** 想要常亮（切回分頁時會自動再要一次） */
  wanted: Readonly<Ref<boolean>>
  /** 最近一次要求失敗的原因（例如省電模式、權限政策） */
  error: Readonly<Ref<unknown>>
  /** 要求常亮；成功回傳 true */
  request: () => Promise<boolean>
  /** 不再需要常亮 */
  release: () => Promise<void>
}

export function useWakeLock(): UseWakeLockReturn {
  const active = ref(false)
  const wanted = ref(false)
  const error = shallowRef<unknown>(null)
  let sentinel: WakeLockSentinelLike | null = null

  const onReleased = (): void => {
    active.value = false
    sentinel = null
  }

  async function acquire(): Promise<boolean> {
    const api = wakeLockApi()
    if (!api) return false
    if (sentinel && !sentinel.released) return true
    try {
      const s = await api.request('screen')
      // 等待期間已經不要了
      if (!wanted.value) {
        await s.release()
        return false
      }
      sentinel = s
      s.addEventListener('release', onReleased)
      active.value = true
      error.value = null
      return true
    } catch (e) {
      error.value = e
      active.value = false
      return false
    }
  }

  async function request(): Promise<boolean> {
    wanted.value = true
    return acquire()
  }

  async function release(): Promise<void> {
    wanted.value = false
    const s = sentinel
    sentinel = null
    active.value = false
    if (s && !s.released) {
      s.removeEventListener('release', onReleased)
      await s.release().catch(() => undefined)
    }
  }

  // 分頁隱藏時瀏覽器會自動釋放；回來時再要一次
  const onVisibility = (): void => {
    if (wanted.value && document.visibilityState === 'visible') void acquire()
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility)
  if (getCurrentScope()) {
    onScopeDispose(() => {
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility)
      void release()
    })
  }

  return { isSupported: Boolean(wakeLockApi()), active, wanted, error, request, release }
}

// ---------------------------------------------------------------- fullscreen

export interface UseFullscreenOptions {
  /** 全螢幕期間保持螢幕常亮（Screen Wake Lock），預設 false */
  keepAwake?: MaybeRefOrGetter<boolean>
  /** 行動版瀏覽器的導覽列，預設 'hide' */
  navigationUI?: FullscreenNavigationUI
}

export interface UseFullscreenReturn {
  isSupported: boolean
  /** target（或整頁）目前是全螢幕 */
  isFullscreen: Readonly<Ref<boolean>>
  /** keepAwake 時：螢幕常亮中 */
  awake: Readonly<Ref<boolean>>
  /** 最近一次進入 / 離開失敗的原因 */
  error: Readonly<Ref<unknown>>
  /** 進入全螢幕；需要在使用者操作（點擊、按鍵）當下呼叫。成功回傳 true */
  enter: () => Promise<boolean>
  /** 離開全螢幕 */
  exit: () => Promise<boolean>
  toggle: () => Promise<boolean>
}

/**
 * @param target 要全螢幕的元素（ref、getter 或元素）；不給或為 null 時是整頁
 */
export function useFullscreen(
  target?: MaybeRefOrGetter<HTMLElement | null | undefined>,
  options: UseFullscreenOptions = {},
): UseFullscreenReturn {
  const current = shallowRef<Element | null>(getFullscreenElement())
  const error = shallowRef<unknown>(null)
  const wake = useWakeLock()

  const element = (): FullscreenElementLike | null => {
    const t = toValue(target)
    if (t) return t as FullscreenElementLike
    return (doc()?.documentElement as FullscreenElementLike | undefined) ?? null
  }
  const isFullscreen = computed(() => current.value !== null && current.value === element())

  const sync = (): void => {
    current.value = getFullscreenElement()
  }
  const d = doc()
  if (d) {
    d.addEventListener('fullscreenchange', sync)
    d.addEventListener('webkitfullscreenchange', sync)
  }

  watch(
    () => isFullscreen.value && Boolean(toValue(options.keepAwake)),
    (on) => {
      if (on) void wake.request()
      else if (wake.wanted.value) void wake.release()
    },
    { immediate: true },
  )

  if (getCurrentScope()) {
    onScopeDispose(() => {
      d?.removeEventListener('fullscreenchange', sync)
      d?.removeEventListener('webkitfullscreenchange', sync)
    })
  }

  async function enter(): Promise<boolean> {
    const el = element()
    if (!el) return false
    if (isFullscreen.value) return true
    try {
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: options.navigationUI ?? 'hide' })
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen()
      else throw new Error('Fullscreen API is not available')
      sync()
      error.value = null
      return true
    } catch (e) {
      error.value = e
      sync()
      return false
    }
  }

  async function exit(): Promise<boolean> {
    const dd = doc()
    if (!dd || !getFullscreenElement()) {
      sync()
      return true
    }
    try {
      if (dd.exitFullscreen) await dd.exitFullscreen()
      else if (dd.webkitExitFullscreen) await dd.webkitExitFullscreen()
      sync()
      error.value = null
      return true
    } catch (e) {
      error.value = e
      sync()
      return false
    }
  }

  const toggle = (): Promise<boolean> => (isFullscreen.value ? exit() : enter())

  return { isSupported: isFullscreenSupported(), isFullscreen, awake: wake.active, error, enter, exit, toggle }
}
