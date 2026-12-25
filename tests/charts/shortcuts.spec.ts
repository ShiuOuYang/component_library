import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mountSample } from './mountSample'
import { CHART_SAMPLES } from './samples'

/**
 * 焦點在圖上時，瀏覽器自己的快捷鍵照樣有反應，也不會動到圖。
 * 只看按了哪個鍵的話，Alt + ←（上一頁）會被當成 ←、Ctrl + −（縮小網頁）會被當成縮小圖
 */
const SHORTCUTS: Record<string, KeyboardEventInit> = {
  'Ctrl + P 列印': { key: 'p', ctrlKey: true },
  'Ctrl + F 找字': { key: 'f', ctrlKey: true },
  'Ctrl + A 全選': { key: 'a', ctrlKey: true },
  'Ctrl + C 複製': { key: 'c', ctrlKey: true },
  'Ctrl + R 重新整理': { key: 'r', ctrlKey: true },
  'Ctrl + + 放大網頁': { key: '+', ctrlKey: true },
  'Ctrl + = 放大網頁': { key: '=', ctrlKey: true },
  'Ctrl + - 縮小網頁': { key: '-', ctrlKey: true },
  'Ctrl + 0 還原大小': { key: '0', ctrlKey: true },
  'Ctrl + 1 切換分頁': { key: '1', ctrlKey: true },
  'Ctrl + Home 頁首': { key: 'Home', ctrlKey: true },
  'Ctrl + End 頁尾': { key: 'End', ctrlKey: true },
  'Alt + ← 上一頁': { key: 'ArrowLeft', altKey: true },
  'Alt + → 下一頁': { key: 'ArrowRight', altKey: true },
  '⌘ + ← 上一頁': { key: 'ArrowLeft', metaKey: true },
  '⌘ + ↓ 頁尾': { key: 'ArrowDown', metaKey: true },
  '⌘ + P 列印': { key: 'p', metaKey: true },
}
/** 圖自己有用到的：Alt + 方向鍵搬節點 */
const OWN: Record<string, string[]> = { NetworkGraph: ['Alt + ← 上一頁', 'Alt + → 下一頁'] }

let done: (() => void) | null = null
afterEach(() => {
  done?.()
  done = null
})

describe('焦點在圖上時，瀏覽器的快捷鍵照樣有反應', () => {
  it.each(CHART_SAMPLES.map((s) => s.name))('%s', async (name) => {
    const w = await mountSample(name)
    done = () => w.unmount()
    // 停得到、又不是按鈕的：圖本身、一個個的節點、名稱
    const stops = [w.element, ...w.element.querySelectorAll('[tabindex="0"]')].filter((el) => el.getAttribute('tabindex') === '0' && el.tagName !== 'BUTTON')
    const taken = new Set<string>()
    for (const el of stops.slice(0, 6)) {
      const press = (init: KeyboardEventInit) => {
        const event = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true })
        el.dispatchEvent(event)
        return event.defaultPrevented
      }
      // 先走一步：有些圖要有目前的點才會處理
      press({ key: 'ArrowRight' })
      await nextTick()
      const sent = () => Object.entries(w.emitted()).filter(([event]) => event !== 'keydown').map(([event, calls]) => `${event} ${calls.length}`).join()
      for (const [what, init] of Object.entries(SHORTCUTS)) {
        const before = sent()
        if (press(init) || sent() !== before) taken.add(what)
      }
      await nextTick()
    }
    expect([...taken]).toEqual(OWN[name] ?? [])
  })
})
