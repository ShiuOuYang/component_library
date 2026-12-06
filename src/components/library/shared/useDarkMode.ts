import { computed, readonly, ref, type ComputedRef, type Ref } from 'vue'
import { readStoredString, writeStoredString } from './safeStorage'

/**
 * useDarkMode（CHPT 主題） - 深色模式的唯一真實來源
 *
 * 在此之前專案有四套互不相通的機制：tailwind.config 沒設 darkMode（落回 media）、
 * 切換鈕往 <body> 加 .dark-mode、元件寫 Tailwind 的 dark: 前綴、舊的
 * src/style.css（已移除）用 prefers-color-scheme。
 * 結果按下切換鈕時 dark: 一個都不會生效。
 *
 * 現在統一為 class 策略：
 *   1. tailwind.config.js 設 darkMode: 'class'
 *   2. 本 composable 在 <html> 掛 / 卸 `.dark` → Tailwind 的 dark: 生效
 *   3. tokensPlugin.js 在 `.dark` 下覆寫 CSS 變數 → scoped CSS 自動翻轉
 *   4. 同時保留 <body> 的 .dark-mode / data-dark-mode，舊有樣式零改動
 *
 * 用法：
 * ```ts
 * import { useDarkMode } from '@/components/library/shared/useDarkMode'
 *
 * const { isDark, mode, toggle, setMode } = useDarkMode()
 * toggle()            // light ⇄ dark
 * setMode('system')   // 跟隨作業系統
 * ```
 *
 * 應用程式進入點請呼叫一次 `initDarkMode()`（main.js 已接），
 * 以便在首次渲染前套用使用者上次的選擇。
 */

/** 主題模式：明確指定亮/暗，或跟隨作業系統 */
export type ChptThemeMode = 'light' | 'dark' | 'system'

/** localStorage 鍵名 */
export const THEME_STORAGE_KEY = 'chpt-theme'

const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined'

/** 讀取先前儲存的偏好；讀不到或值不合法則回傳 'system' */
function readStoredMode(): ChptThemeMode {
  if (!isBrowser) return 'system'
  // Safari 無痕模式等情境讀取會丟錯：safeStorage 讀不到就回 null
  const raw = readStoredString(THEME_STORAGE_KEY)
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system'
}

/** 目前作業系統是否偏好深色 */
function prefersDark(): boolean {
  if (!isBrowser || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

// ===== module-scoped 全域狀態（所有呼叫端共享同一份）=====
const mode: Ref<ChptThemeMode> = ref<ChptThemeMode>(readStoredMode())
const systemDark = ref(prefersDark())
/**
 * 列印中強制淺色：瀏覽器預設不印背景色，深色模式直接印會變成白紙上的淺色字。
 * 用計數而不是布林，Ctrl+P 的 beforeprint 與 usePrint 同時要求時不會互相解除。
 */
const printLight = ref(0)

const isDark: ComputedRef<boolean> = computed(() =>
  printLight.value > 0 ? false : mode.value === 'system' ? systemDark.value : mode.value === 'dark'
)

/** 把目前狀態寫進 DOM */
function applyToDom(): void {
  if (!isBrowser) return
  const dark = isDark.value

  // 主要機制：<html class="dark"> → Tailwind dark: 與 tokensPlugin 的 .dark 變數
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')

  // 相容既有樣式：<body class="dark-mode"> / data-dark-mode
  document.body?.classList.toggle('dark-mode', dark)
  document.body?.classList.toggle('light-mode', !dark)
  document.body?.setAttribute('data-dark-mode', String(dark))
}

/** 設定主題模式 */
function setMode(next: ChptThemeMode): void {
  mode.value = next
  // 寫入失敗不影響當次切換
  if (isBrowser) writeStoredString(THEME_STORAGE_KEY, next)
  applyToDom()
}

/** 明暗互切；目前為 system 時，切到與現況相反的明確模式 */
function toggle(): void {
  setMode(isDark.value ? 'light' : 'dark')
}

/**
 * 列印期間暫時切回淺色（不寫入偏好）；回傳解除函式，可重複呼叫但只會解除一次。
 * usePrint 會自動呼叫；自己處理列印流程時也可以用。
 */
export function holdLightForPrint(): () => void {
  printLight.value++
  applyToDom()
  let released = false
  return () => {
    if (released) return
    released = true
    printLight.value = Math.max(0, printLight.value - 1)
    applyToDom()
  }
}

let initialized = false
let mediaQuery: MediaQueryList | null = null

/**
 * 初始化：套用已儲存的偏好並開始監聽作業系統變化。
 * 可重複呼叫，只有第一次會真正執行。
 */
export function initDarkMode(): void {
  if (!isBrowser || initialized) return
  initialized = true

  if (typeof window.matchMedia === 'function') {
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => {
      systemDark.value = event.matches
      // 只有跟隨系統時才需要重新套用
      if (mode.value === 'system') applyToDom()
    }
    // Safari < 14 沒有 addEventListener，退回 addListener
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', onChange)
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(onChange)
    }
  }

  // 使用者直接按 Ctrl+P / 瀏覽器選單列印時也切回淺色
  let releasePrint: (() => void) | null = null
  window.addEventListener('beforeprint', () => {
    releasePrint ??= holdLightForPrint()
  })
  window.addEventListener('afterprint', () => {
    releasePrint?.()
    releasePrint = null
  })

  applyToDom()
}

export function useDarkMode() {
  // 元件先用到時才初始化，應用程式沒接 initDarkMode() 也能運作
  initDarkMode()

  return {
    /** 目前是否為深色（唯讀） */
    isDark,
    /** 目前模式：light / dark / system（唯讀，請用 setMode 變更） */
    mode: readonly(mode),
    /** 作業系統是否偏好深色（唯讀） */
    systemDark: readonly(systemDark),
    setMode,
    toggle,
  }
}

export default useDarkMode
