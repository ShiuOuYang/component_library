import { computed, getCurrentScope, onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

/**
 * useTitleBadge — 分頁標題與網站圖示上的未讀數
 *
 * 系統開在背景分頁時，使用者看不到右上角的通知鈴：
 * - 標題前面加上數字「(3) 工單管理｜MES」，超過 max 顯示「99+」；0 時拿掉
 * - favicon：在網站圖示右上角畫紅點（可帶數字）；0 時還原
 * - attention：分頁在背景而且有未讀時，標題每隔一段時間和這段文字交替（「⚠ 新警報」），切回分頁就停
 *
 * 其他程式（路由、ChptPageHeader 的 document-title）改了標題時會自動接上前綴；結束時還原成「目前的」標題（不含前綴）。
 */

export interface TitleBadgeFaviconOptions {
  /** 紅點顏色，預設 '#dc2626' */
  color?: string
  /** 點上顯示數字（大於 9 顯示「9+」），預設 false */
  showCount?: boolean
}

export interface UseTitleBadgeOptions {
  /** 超過時顯示「max+」，預設 99 */
  max?: number
  /** 標題前綴，預設 `(${label}) `；label 已套用 max */
  prefix?: (label: string, count: number) => string
  /** 在 favicon 上畫紅點；預設 false */
  favicon?: boolean | TitleBadgeFaviconOptions
  /** 分頁在背景且有未讀時，標題與這段文字交替 */
  attention?: MaybeRefOrGetter<string | undefined>
  /** 交替間隔（ms），預設 1500 */
  attentionInterval?: number
}

export interface UseTitleBadgeReturn {
  /** 不含前綴的標題（其他程式改標題時會跟著更新） */
  baseTitle: Readonly<Ref<string>>
  /** 目前套用的標題 */
  title: Readonly<Ref<string>>
  /** 停止並還原標題與 favicon */
  stop: () => void
}

/** 數字 → 顯示文字：0 → ''、120 → '99+' */
export function badgeLabel(count: number, max = 99): string {
  if (!Number.isFinite(count) || count <= 0) return ''
  return count > max ? `${max}+` : String(Math.floor(count))
}

const defaultPrefix = (label: string): string => `(${label}) `

// ---------------------------------------------------------------- favicon

interface FaviconState {
  link: HTMLLinkElement
  original: string | null
  created: boolean
  image: Promise<HTMLImageElement | null> | null
}

function findIconLink(): HTMLLinkElement | null {
  return document.querySelector<HTMLLinkElement>('link[rel~="icon"]')
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** 把原本的圖示畫上紅點；畫不出來（跨網域、沒有 canvas）時回傳 null */
export async function drawFaviconBadge(
  base: HTMLImageElement | null,
  label: string,
  options: TitleBadgeFaviconOptions = {},
): Promise<string | null> {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  let ctx: CanvasRenderingContext2D | null = null
  try {
    ctx = canvas.getContext('2d')
  } catch {
    ctx = null
  }
  if (!ctx) return null
  if (base) {
    try {
      ctx.drawImage(base, 0, 0, size, size)
    } catch {
      /* 畫不出原圖時只畫紅點 */
    }
  }
  const showCount = Boolean(options.showCount && label)
  const r = showCount ? 22 : 16
  const cx = size - r - 1
  const cy = r + 1
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = options.color ?? '#dc2626'
  ctx.fill()
  ctx.lineWidth = 4
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()
  if (showCount) {
    const text = Number.parseInt(label, 10) > 9 ? '9+' : label
    ctx.fillStyle = '#ffffff'
    ctx.font = `bold ${text.length > 1 ? 24 : 30}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, cx, cy + 2)
  }
  try {
    return canvas.toDataURL('image/png')
  } catch {
    // 原圖跨網域，canvas 被污染
    return null
  }
}

// ---------------------------------------------------------------- composable

export function useTitleBadge(count: MaybeRefOrGetter<number>, options: UseTitleBadgeOptions = {}): UseTitleBadgeReturn {
  const hasDoc = typeof document !== 'undefined'
  const max = options.max ?? 99
  const makePrefix = options.prefix ?? defaultPrefix
  const baseTitle = ref(hasDoc ? document.title : '')
  const hidden = ref(hasDoc ? document.visibilityState === 'hidden' : false)
  const flash = ref(false)

  const label = computed(() => badgeLabel(toValue(count), max))
  const prefix = computed(() => (label.value ? makePrefix(label.value, toValue(count)) : ''))
  const attentionText = computed(() => toValue(options.attention) || '')
  const title = computed(() => {
    if (flash.value && attentionText.value) return attentionText.value
    return prefix.value + baseTitle.value
  })

  let applied: string | null = null
  /** 我們套過的前綴（其他程式把含前綴的標題寫回來時要拿掉） */
  const seenPrefixes = new Set<string>()
  let stopped = false

  function apply(): void {
    if (!hasDoc || stopped) return
    if (prefix.value) seenPrefixes.add(prefix.value)
    applied = title.value
    if (document.title !== applied) document.title = applied
  }

  /** 標題被別人改了：當成新的 base（去掉我們的前綴） */
  function onExternalTitle(): void {
    if (stopped) return
    const now = document.title
    if (now === applied) return
    if (attentionText.value && now === attentionText.value) return
    let base = now
    for (const p of seenPrefixes) {
      if (p && base.startsWith(p)) {
        base = base.slice(p.length)
        break
      }
    }
    baseTitle.value = base
    apply()
  }

  let observer: MutationObserver | null = null
  function observeTitle(): void {
    if (!hasDoc || typeof MutationObserver === 'undefined') return
    let el = document.querySelector('title')
    if (!el) {
      el = document.createElement('title')
      document.head.appendChild(el)
    }
    observer = new MutationObserver(onExternalTitle)
    observer.observe(el, { childList: true, characterData: true, subtree: true })
  }

  // ---- attention：背景分頁交替顯示 ----
  let flashTimer: ReturnType<typeof setInterval> | undefined
  function updateFlash(): void {
    clearInterval(flashTimer)
    flashTimer = undefined
    flash.value = false
    if (stopped || !hidden.value || !label.value || !attentionText.value) return
    flashTimer = setInterval(() => {
      flash.value = !flash.value
    }, options.attentionInterval ?? 1500)
  }
  const onVisibility = (): void => {
    hidden.value = document.visibilityState === 'hidden'
  }

  // ---- favicon ----
  const faviconOptions: TitleBadgeFaviconOptions | null =
    options.favicon === true ? {} : options.favicon ? options.favicon : null
  let fav: FaviconState | null = null
  let faviconSeq = 0
  async function updateFavicon(): Promise<void> {
    if (!hasDoc || !faviconOptions) return
    const id = ++faviconSeq
    if (!label.value) {
      restoreFavicon()
      return
    }
    if (!fav) {
      let link = findIconLink()
      const created = !link
      if (!link) {
        link = document.createElement('link')
        link.rel = 'icon'
        document.head.appendChild(link)
      }
      const original = created ? null : link.getAttribute('href')
      fav = { link, original, created, image: original ? loadImage(link.href) : null }
    }
    const state = fav
    const img = state.image ? await state.image : null
    const url = await drawFaviconBadge(img, label.value, faviconOptions)
    // 等待期間數字又變了、或已經還原
    if (id !== faviconSeq || fav !== state || !url) return
    state.link.href = url
  }
  function restoreFavicon(): void {
    if (!fav) return
    const { link, original, created } = fav
    fav = null
    if (created) link.remove()
    else if (original !== null) link.setAttribute('href', original)
  }

  if (hasDoc) {
    observeTitle()
    document.addEventListener('visibilitychange', onVisibility)
    watch(title, apply, { immediate: true })
    watch([hidden, label, attentionText], updateFlash, { immediate: true })
    if (faviconOptions) watch(label, () => void updateFavicon(), { immediate: true })
  }

  function stop(): void {
    if (stopped || !hasDoc) return
    observer?.disconnect()
    clearInterval(flashTimer)
    document.removeEventListener('visibilitychange', onVisibility)
    faviconSeq++
    restoreFavicon()
    // 還原成目前的 base（中間別人改過的標題要保留）
    document.title = baseTitle.value
    stopped = true
  }
  if (getCurrentScope()) onScopeDispose(stop)

  return { baseTitle, title, stop }
}
