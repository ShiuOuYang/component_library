import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'

/** 每一題重新載入：iPhone 的處理整個頁面只做一次 */
async function load() {
  vi.resetModules()
  return (await import('@/components/library/shared/onClickOutside')).onClickOutside
}

let wrapper: VueWrapper | null = null
async function open(hasPanel = true) {
  const onClickOutside = await load()
  const run = vi.fn()
  const Panel = {
    setup() {
      const el = ref<HTMLElement | null>(null)
      onClickOutside(el, run)
      return () => (hasPanel ? h('div', { ref: el, id: 'panel' }, [h('button', { id: 'inside' }, '裡面')]) : null)
    },
  }
  wrapper = mount(Panel, { attachTo: document.body })
  return run
}
const at = (id: string) => document.getElementById(id)!
const press = (id: string) => at(id).dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }))
const click = (id: string, detail = 1) => at(id).dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, detail }))

beforeEach(() => {
  vi.useFakeTimers()
  document.body.innerHTML = '<div id="outside"><p id="blocker"></p></div>'
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('onClickOutside', () => {
  it('點外面執行，點裡面不執行', async () => {
    const run = await open()
    press('inside')
    click('inside')
    vi.runAllTimers()
    expect(run).not.toHaveBeenCalled()
    press('outside')
    click('outside')
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('從裡面按下、拖到外面才放開（選文字）不算；下一次從外面點仍然算', async () => {
    const run = await open()
    press('inside')
    click('outside')
    vi.runAllTimers()
    expect(run).not.toHaveBeenCalled()
    press('outside')
    click('outside')
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('按下去的那一刻被別的元件攔走（拖曳的把手）：不會沿用上一次在裡面按下的，照樣收得起來', async () => {
    const run = await open()
    press('inside')
    click('inside')
    vi.runAllTimers()
    click('outside') // 沒有收到 pointerdown
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('鍵盤或程式觸發的 click 沒有「從哪裡按下」：在外面就算', async () => {
    const run = await open()
    press('inside') // 上一下是在裡面按的
    click('outside', 0)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('同一下只執行一次（點標籤時，瀏覽器會馬上再補一個 click）', async () => {
    const run = await open()
    press('outside')
    click('outside')
    click('outside')
    expect(run).toHaveBeenCalledTimes(1)
    vi.runAllTimers()
    click('outside')
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('外面的元件攔下 click 也收得起來', async () => {
    const run = await open()
    at('blocker').addEventListener('click', (e) => e.stopPropagation())
    press('blocker')
    click('blocker')
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('元素還沒畫出來時不執行；元件卸載後不再監聽', async () => {
    const listeners = new Set<unknown>()
    const key = (type: string, options: unknown) => `${type}/${!!(options as AddEventListenerOptions | undefined)?.capture}`
    vi.spyOn(window, 'addEventListener').mockImplementation((type, _run, options) => void listeners.add(key(type, options)))
    vi.spyOn(window, 'removeEventListener').mockImplementation((type, _run, options) => void listeners.delete(key(type, options)))
    await open(false)
    expect([...listeners].sort()).toEqual(['click/true', 'pointerdown/false'])
    wrapper!.unmount()
    expect(listeners.size).toBe(0)
    vi.mocked(window.addEventListener).mockRestore()
    vi.mocked(window.removeEventListener).mockRestore()

    const empty = await open(false)
    click('outside')
    expect(empty).not.toHaveBeenCalled()
    wrapper!.unmount()
    vi.runAllTimers()

    const run = await open()
    wrapper!.unmount()
    click('outside')
    expect(run).not.toHaveBeenCalled()
  })

  it.each([
    ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 5, true],
    ['iPad（自稱是 Mac）', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, true],
    ['Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0, false],
    ['Android', 'Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5, false],
  ])('%s：Safari 點空白處不送 click，body 底下每一塊各放一個空的監聽，只放一次', async (_name, userAgent, maxTouchPoints, needed) => {
    vi.stubGlobal('navigator', { userAgent, maxTouchPoints })
    const listen = vi.spyOn(at('outside'), 'addEventListener')
    await open()
    expect(listen.mock.calls.filter(([type]) => type === 'click')).toHaveLength(needed ? 1 : 0)
    listen.mockClear()
    const { onClickOutside } = await import('@/components/library/shared/onClickOutside') // 同一份，不重新載入
    const second = mount({ setup: () => (onClickOutside(ref(null), () => {}), () => null) })
    expect(listen.mock.calls.filter(([type]) => type === 'click')).toHaveLength(0)
    second.unmount()
    vi.unstubAllGlobals()
  })
})
