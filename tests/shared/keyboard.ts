/**
 * 假的螢幕鍵盤：jsdom 沒有 visualViewport。
 * 真的手機上鍵盤打開時 window.innerHeight、documentElement.clientHeight 不變，只有 visualViewport 變矮
 */
interface View {
  height: number
  offsetTop: number
  scale: number
}

export function fakeKeyboard(height = 768) {
  const view = Object.assign(new EventTarget(), { width: 360, height, offsetLeft: 0, offsetTop: 0, scale: 1 })
  const before = [Object.getOwnPropertyDescriptor(window, 'visualViewport'), Object.getOwnPropertyDescriptor(window, 'innerHeight')]
  Object.defineProperty(window, 'visualViewport', { value: view, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: height, configurable: true, writable: true })
  Object.defineProperty(document.documentElement, 'clientHeight', { value: height, configurable: true })
  const change = (now: Partial<View>, type = 'resize') => {
    Object.assign(view, now)
    view.dispatchEvent(new Event(type))
  }
  return {
    /** 打開（或變高、變矮） */
    open: (covers: number) => change({ height: height - covers }),
    /** 看得到的那一塊往下移 */
    pan: (offsetTop: number) => change({ offsetTop }, 'scroll'),
    close: () => change({ height, offsetTop: 0 }),
    set: change,
    restore() {
      for (const [i, name] of (['visualViewport', 'innerHeight'] as const).entries()) {
        const own = before[i]
        if (own) Object.defineProperty(window, name, own)
        else delete (window as unknown as Record<string, unknown>)[name]
      }
      delete (document.documentElement as unknown as Record<string, unknown>).clientHeight
    },
  }
}

/** 給元素一個位置（jsdom 不排版） */
export function layout(el: Element, at: () => { top: number; bottom: number; left?: number; right?: number }): void {
  el.getBoundingClientRect = () => {
    const { top, bottom, left = 0, right = 300 } = at()
    return { top, bottom, left, right, width: right - left, height: bottom - top, x: left, y: top, toJSON: () => ({}) }
  }
  Object.defineProperties(el, {
    offsetHeight: { get: () => at().bottom - at().top, configurable: true },
    offsetWidth: { get: () => (at().right ?? 300) - (at().left ?? 0), configurable: true },
  })
}
