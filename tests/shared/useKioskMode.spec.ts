import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useKioskMode, type KioskBlock } from '@/components/library/shared/useKioskMode'

const SELECT_ATTR = 'data-chpt-kiosk-noselect'

function setup(options: Parameters<typeof useKioskMode>[0] = {}) {
  const scope = effectScope()
  const blocked: KioskBlock[] = []
  const kiosk = scope.run(() => useKioskMode({ fullscreen: false, keepAwake: false, onBlocked: (k) => blocked.push(k), ...options }))!
  return { kiosk, blocked, scope }
}

const key = (init: KeyboardEventInit) => {
  const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  document.body.dispatchEvent(e)
  return e
}

let scope: ReturnType<typeof effectScope> | null = null
beforeEach(() => {
  history.replaceState(null, '')
})
afterEach(() => {
  scope?.stop()
  scope = null
})

describe('useKioskMode', () => {
  it('進入後擋下縮放、重新整理、右鍵與 Alt+←，離開後恢復', async () => {
    const s = setup()
    scope = s.scope
    await s.kiosk.enter()
    expect(s.kiosk.active.value).toBe(true)
    expect(key({ key: '+', ctrlKey: true }).defaultPrevented).toBe(true)
    expect(key({ key: 'F5' }).defaultPrevented).toBe(true)
    expect(key({ key: 'r', metaKey: true }).defaultPrevented).toBe(true)
    expect(key({ key: 'ArrowLeft', altKey: true }).defaultPrevented).toBe(true)
    expect(key({ key: 'a' }).defaultPrevented).toBe(false)
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    document.body.dispatchEvent(menu)
    expect(menu.defaultPrevented).toBe(true)
    const wheel = new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true })
    document.body.dispatchEvent(wheel)
    expect(wheel.defaultPrevented).toBe(true)
    expect(s.blocked).toEqual(['zoom', 'reload', 'reload', 'back', 'contextMenu', 'zoom'])

    await s.kiosk.exit()
    expect(s.kiosk.active.value).toBe(false)
    expect(key({ key: 'F5' }).defaultPrevented).toBe(false)
  })

  it('上一頁：進入時多推一筆歷史，popstate 時再推回去', async () => {
    const s = setup()
    scope = s.scope
    const push = vi.spyOn(history, 'pushState')
    await s.kiosk.enter()
    expect(push).toHaveBeenCalledTimes(1)
    window.dispatchEvent(new PopStateEvent('popstate'))
    expect(push).toHaveBeenCalledTimes(2)
    expect(s.blocked).toEqual(['back'])
    const back = vi.spyOn(history, 'back').mockImplementation(() => undefined)
    await s.kiosk.exit()
    expect(back).toHaveBeenCalledTimes(1)
    push.mockRestore()
    back.mockRestore()
  })

  it('關閉選項時不擋；選取文字鎖定用 html 屬性', async () => {
    const s = setup({ blockReload: false, blockBack: false })
    scope = s.scope
    await s.kiosk.enter()
    expect(key({ key: 'F5' }).defaultPrevented).toBe(false)
    expect(key({ key: 'ArrowLeft', altKey: true }).defaultPrevented).toBe(false)
    expect(document.documentElement.hasAttribute(SELECT_ATTR)).toBe(true)
    expect(document.getElementById('chpt-kiosk-style')?.textContent).toContain('user-select:none')
    await s.kiosk.exit()
    expect(document.documentElement.hasAttribute(SELECT_ATTR)).toBe(false)
  })

  it('全螢幕：進入時要求、被使用者關掉時 fullscreenLost', async () => {
    const root = document.documentElement as HTMLElement & { requestFullscreen?: unknown }
    let fsEl: Element | null = null
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fsEl })
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true })
    root.requestFullscreen = vi.fn(async () => {
      fsEl = root
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    document.exitFullscreen = vi.fn(async () => {
      fsEl = null
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    const s = setup({ fullscreen: true })
    scope = s.scope
    expect(await s.kiosk.enter()).toBe(true)
    expect(s.kiosk.isFullscreen.value).toBe(true)
    expect(s.kiosk.fullscreenLost.value).toBe(false)
    // 使用者按 Esc
    fsEl = null
    document.dispatchEvent(new Event('fullscreenchange'))
    expect(s.kiosk.fullscreenLost.value).toBe(true)
    await s.kiosk.resumeFullscreen()
    expect(s.kiosk.fullscreenLost.value).toBe(false)
    await s.kiosk.exit()
    expect(document.exitFullscreen).toHaveBeenCalled()
    delete root.requestFullscreen
    delete (document as { fullscreenElement?: unknown }).fullscreenElement
    delete (document as { fullscreenEnabled?: unknown }).fullscreenEnabled
    delete (document as { exitFullscreen?: unknown }).exitFullscreen
  })
})
