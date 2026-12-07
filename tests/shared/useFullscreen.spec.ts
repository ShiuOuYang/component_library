import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { useFullscreen, useWakeLock, isFullscreenSupported } from '@/components/library/shared/useFullscreen'
import ChptFullscreenToggle from '@/components/library/ui/ChptFullscreenToggle.vue'

/** jsdom 沒有 Fullscreen API：自己模擬 document.fullscreenElement 與 fullscreenchange */
let fsEl: Element | null = null
function setFullscreen(el: Element | null) {
  fsEl = el
  document.dispatchEvent(new Event('fullscreenchange'))
}
function installFullscreen() {
  Object.defineProperty(document, 'fullscreenElement', { get: () => fsEl, configurable: true })
  Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true })
  Element.prototype.requestFullscreen = vi.fn(function (this: Element) {
    setFullscreen(this)
    return Promise.resolve()
  })
  document.exitFullscreen = vi.fn(() => {
    setFullscreen(null)
    return Promise.resolve()
  })
}

/** 模擬 Screen Wake Lock */
function installWakeLock() {
  const sentinels: (EventTarget & { released: boolean; release: () => Promise<void> })[] = []
  const request = vi.fn(async () => {
    const s = Object.assign(new EventTarget(), {
      released: false,
      release: vi.fn(async () => {
        s.released = true
        s.dispatchEvent(new Event('release'))
      }),
    })
    sentinels.push(s)
    return s
  })
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
  return { request, sentinels }
}

beforeEach(() => {
  fsEl = null
  installFullscreen()
})
afterEach(() => {
  Object.defineProperty(navigator, 'wakeLock', { value: undefined, configurable: true })
  document.body.innerHTML = ''
})

describe('useFullscreen', () => {
  it('支援偵測；不給 target 時整頁全螢幕', async () => {
    expect(isFullscreenSupported()).toBe(true)
    const scope = effectScope()
    const fs = scope.run(() => useFullscreen())!
    expect(fs.isFullscreen.value).toBe(false)
    expect(await fs.enter()).toBe(true)
    expect(document.documentElement.requestFullscreen).toHaveBeenCalled()
    expect(fs.isFullscreen.value).toBe(true)
    await fs.toggle()
    expect(fs.isFullscreen.value).toBe(false)
    scope.stop()
  })

  it('target：只有那個元素全螢幕才算；使用者按 Esc 離開時狀態跟著更新', async () => {
    const a = document.createElement('div')
    const b = document.createElement('div')
    document.body.append(a, b)
    const target = ref<HTMLElement | null>(a)
    const scope = effectScope()
    const fs = scope.run(() => useFullscreen(target))!
    await fs.enter()
    expect(fs.isFullscreen.value).toBe(true)
    setFullscreen(b)
    expect(fs.isFullscreen.value).toBe(false)
    setFullscreen(a)
    expect(fs.isFullscreen.value).toBe(true)
    // 瀏覽器自己離開（Esc）
    setFullscreen(null)
    expect(fs.isFullscreen.value).toBe(false)
    scope.stop()
  })

  it('被拒（不是使用者操作）時回傳 false、原因在 error', async () => {
    const denied = new TypeError('Permissions check failed')
    Element.prototype.requestFullscreen = vi.fn(() => Promise.reject(denied))
    const scope = effectScope()
    const fs = scope.run(() => useFullscreen())!
    expect(await fs.enter()).toBe(false)
    expect(fs.error.value).toBe(denied)
    expect(fs.isFullscreen.value).toBe(false)
    scope.stop()
  })

  it('keepAwake：全螢幕時要求常亮，離開時釋放', async () => {
    const { request, sentinels } = installWakeLock()
    const scope = effectScope()
    const fs = scope.run(() => useFullscreen(undefined, { keepAwake: true }))!
    await fs.enter()
    await flushPromises()
    expect(request).toHaveBeenCalledWith('screen')
    expect(fs.awake.value).toBe(true)
    await fs.exit()
    await flushPromises()
    expect(sentinels[0].released).toBe(true)
    expect(fs.awake.value).toBe(false)
    scope.stop()
  })

  it('scope 結束後不再跟著 fullscreenchange 更新', async () => {
    const scope = effectScope()
    const fs = scope.run(() => useFullscreen())!
    scope.stop()
    setFullscreen(document.documentElement)
    expect(fs.isFullscreen.value).toBe(false)
  })
})

describe('useWakeLock', () => {
  it('分頁隱藏時瀏覽器會釋放；回到分頁時自動再要一次', async () => {
    const { request, sentinels } = installWakeLock()
    const scope = effectScope()
    const w = scope.run(() => useWakeLock())!
    expect(w.isSupported).toBe(true)
    expect(await w.request()).toBe(true)
    expect(w.active.value).toBe(true)
    // 瀏覽器自動釋放
    await sentinels[0].release()
    expect(w.active.value).toBe(false)
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(request).toHaveBeenCalledTimes(2)
    expect(w.active.value).toBe(true)
    await w.release()
    expect(w.wanted.value).toBe(false)
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(request).toHaveBeenCalledTimes(2)
    scope.stop()
  })

  it('不支援時 request 回傳 false', async () => {
    const w = useWakeLock()
    expect(w.isSupported).toBe(false)
    expect(await w.request()).toBe(false)
  })

  it('被拒時 error 有原因', async () => {
    const denied = new Error('NotAllowedError')
    Object.defineProperty(navigator, 'wakeLock', { value: { request: vi.fn().mockRejectedValue(denied) }, configurable: true })
    const w = useWakeLock()
    expect(await w.request()).toBe(false)
    expect(w.error.value).toBe(denied)
  })
})

describe('ChptFullscreenToggle', () => {
  it('切換圖示與名稱，送出 change（含 Esc 離開）', async () => {
    const box = document.createElement('section')
    document.body.appendChild(box)
    const w = mount(ChptFullscreenToggle, { props: { target: box } })
    const btn = w.find('button')
    expect(btn.attributes('aria-label')).toBe('全螢幕')
    await btn.trigger('click')
    await flushPromises()
    expect(box.requestFullscreen).toHaveBeenCalled()
    expect(w.find('button').attributes('aria-label')).toBe('離開全螢幕')
    expect(w.text()).toContain('fullscreen_exit')
    setFullscreen(null)
    await nextTick()
    expect(w.emitted('change')).toEqual([[true], [false]])
    expect(w.find('button').attributes('aria-label')).toBe('全螢幕')
    w.unmount()
  })

  it('label：顯示文字、不另外給 aria-label', () => {
    const w = mount(ChptFullscreenToggle, { props: { label: true } })
    expect(w.find('button').attributes('aria-label')).toBeUndefined()
    expect(w.find('button').text()).toContain('全螢幕')
    w.unmount()
  })

  it('不支援全螢幕時不顯示', () => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false, configurable: true })
    const w = mount(ChptFullscreenToggle)
    expect(w.find('button').exists()).toBe(false)
    w.unmount()
  })
})
