import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { badgeLabel, useTitleBadge } from '@/components/library/shared/useTitleBadge'

/** MutationObserver 的回呼是 microtask */
const flush = async () => {
  await Promise.resolve()
  await nextTick()
  await Promise.resolve()
}

function setVisibility(state: 'hidden' | 'visible') {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  document.head.innerHTML = '<title>工單管理</title>'
  setVisibility('visible')
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('badgeLabel', () => {
  it('0 與負數為空；超過 max 顯示 max+', () => {
    expect(badgeLabel(0)).toBe('')
    expect(badgeLabel(-2)).toBe('')
    expect(badgeLabel(3)).toBe('3')
    expect(badgeLabel(120)).toBe('99+')
    expect(badgeLabel(12, 9)).toBe('9+')
  })
})

describe('useTitleBadge', () => {
  it('加上前綴、跟著數字變、0 時拿掉；結束時還原', async () => {
    const n = ref(3)
    const scope = effectScope()
    const b = scope.run(() => useTitleBadge(n))!
    await flush()
    expect(document.title).toBe('(3) 工單管理')
    n.value = 150
    await flush()
    expect(document.title).toBe('(99+) 工單管理')
    n.value = 0
    await flush()
    expect(document.title).toBe('工單管理')
    n.value = 1
    await flush()
    expect(b.title.value).toBe('(1) 工單管理')
    scope.stop()
    expect(document.title).toBe('工單管理')
  })

  it('其他程式改標題時接上前綴；寫回含前綴的舊標題也不會變成兩層', async () => {
    const n = ref(2)
    const scope = effectScope()
    const b = scope.run(() => useTitleBadge(n))!
    await flush()
    // 路由切換
    document.title = '庫存查詢'
    await flush()
    expect(document.title).toBe('(2) 庫存查詢')
    expect(b.baseTitle.value).toBe('庫存查詢')
    // 某個元件卸載時把它記住的「(2) 工單管理」寫回來
    document.title = '(2) 工單管理'
    await flush()
    expect(document.title).toBe('(2) 工單管理')
    expect(b.baseTitle.value).toBe('工單管理')
    scope.stop()
    expect(document.title).toBe('工單管理')
  })

  it('自訂前綴', async () => {
    const scope = effectScope()
    scope.run(() => useTitleBadge(5, { prefix: (label) => `[${label} 則] ` }))
    await flush()
    expect(document.title).toBe('[5 則] 工單管理')
    scope.stop()
  })

  it('attention：只有背景分頁且有未讀時交替顯示，切回分頁就停', async () => {
    vi.useFakeTimers()
    const n = ref(1)
    const scope = effectScope()
    scope.run(() => useTitleBadge(n, { attention: '⚠ 新警報', attentionInterval: 1000 }))
    await flush()
    vi.advanceTimersByTime(3000)
    await flush()
    expect(document.title).toBe('(1) 工單管理')
    setVisibility('hidden')
    await flush()
    vi.advanceTimersByTime(1000)
    await flush()
    expect(document.title).toBe('⚠ 新警報')
    vi.advanceTimersByTime(1000)
    await flush()
    expect(document.title).toBe('(1) 工單管理')
    vi.advanceTimersByTime(1000)
    await flush()
    expect(document.title).toBe('⚠ 新警報')
    setVisibility('visible')
    await flush()
    expect(document.title).toBe('(1) 工單管理')
    vi.advanceTimersByTime(5000)
    await flush()
    expect(document.title).toBe('(1) 工單管理')
    scope.stop()
  })

  it('favicon：有未讀時換成畫了紅點的圖示，0 時與結束時還原', async () => {
    document.head.insertAdjacentHTML('beforeend', '<link rel="icon" href="/favicon.svg">')
    const link = document.querySelector('link[rel="icon"]') as HTMLLinkElement
    // jsdom 沒有 canvas 與圖片載入：模擬
    const ctx = { drawImage: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), stroke: vi.fn(), fillText: vi.fn() }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,BADGE')
    vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function (this: HTMLImageElement) {
      queueMicrotask(() => this.onload?.(new Event('load')))
    })
    const n = ref(4)
    const scope = effectScope()
    scope.run(() => useTitleBadge(n, { favicon: { showCount: true } }))
    await flush()
    await flush()
    expect(link.getAttribute('href')).toBe('data:image/png;base64,BADGE')
    expect(ctx.drawImage).toHaveBeenCalled()
    expect(ctx.fillText).toHaveBeenCalledWith('4', expect.any(Number), expect.any(Number))
    n.value = 0
    await flush()
    expect(link.getAttribute('href')).toBe('/favicon.svg')
    n.value = 12
    await flush()
    await flush()
    expect(ctx.fillText).toHaveBeenLastCalledWith('9+', expect.any(Number), expect.any(Number))
    scope.stop()
    expect(link.getAttribute('href')).toBe('/favicon.svg')
  })

  it('favicon：頁面沒有圖示時建立一個，結束時移除；畫不出來時不動', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const scope = effectScope()
    scope.run(() => useTitleBadge(1, { favicon: true }))
    await flush()
    const link = document.querySelector('link[rel="icon"]') as HTMLLinkElement
    expect(link).not.toBeNull()
    expect(link.getAttribute('href')).toBeNull()
    scope.stop()
    expect(document.querySelector('link[rel="icon"]')).toBeNull()
  })
})
