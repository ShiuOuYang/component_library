import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cornerTaken, cornerWidth } from '@/components/library/charts/utils/cornerRoom'
import { mountSample } from './mountSample'

/** 放大之後右上角會多一個「重設縮放」：圖窄的時候不能蓋住標題與圖例（手機上會連圖例都點不到） */

let w: VueWrapper | undefined
afterEach(() => {
  w?.unmount()
  w = undefined
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

/** jsdom 不排版：整張圖寬 width，標題與圖例置中、每個寬 item，其他都是 0 */
function layout(width: number, item: number, top = 10): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const head = this.matches('p, button[aria-pressed], span')
    const w = head ? item : width
    const x = head ? (width - item) / 2 : 0
    return { x, y: head ? top : 0, left: x, right: x + w, top: head ? top : 0, bottom: 400, width: w, height: 20, toJSON: () => ({}) } as DOMRect
  })
}
const reset = () => [...w!.element.querySelectorAll('button')].find((b) => b.textContent!.includes('重設縮放'))!
const press = async (key: string, el: Element = document.activeElement!) => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await flushPromises()
}

describe('cornerTaken', () => {
  const [root, head] = [document.createElement('div'), document.createElement('div')]
  head.innerHTML = '<p>標題</p>'
  root.append(head)

  it('文字伸到按鈕底下才算；比按鈕低的、沒有畫出來的不算', () => {
    const button = cornerWidth('重設縮放')
    layout(400, 400 - 2 * button)
    expect(cornerTaken(root, [head, null], '重設縮放')).toBe(false)
    layout(400, 400 - 2 * button + 4)
    expect(cornerTaken(root, [null, head], '重設縮放')).toBe(true)
    layout(400, 390, 40)
    expect(cornerTaken(root, [head], '重設縮放')).toBe(false)
    layout(0, 0)
    expect(cornerTaken(root, [head], '重設縮放')).toBe(false)
    expect(cornerTaken(null, [head], '重設縮放')).toBe(false)
  })
})

describe('重設縮放放在哪裡', () => {
  it('GanttChart：窄的時候放到時間軸那一排', async () => {
    layout(900, 80)
    w = await mountSample('GanttChart', { showLegend: true })
    ;(w.element.querySelector('[tabindex="0"]') as HTMLElement).focus()
    await press('+')
    expect(reset().style.top).toBe('8px')
    expect(reset().style.right).toBe('8px')
    await press('0')
    layout(300, 290)
    await press('+')
    // 時間軸高 44、按鈕高 26：在這一排的正中間（jsdom 的 offsetTop 是 0）
    expect(reset().style.top).toBe('9px')
    expect(reset().style.right).not.toBe('8px')
  })

  it('StatusScatterMap：窄的時候放進繪圖區，框選的統計往下讓開', async () => {
    layout(900, 80)
    w = await mountSample('StatusScatterMap', { enableZoom: true, enableBoxSelect: true, selection: { x: [0, 100], y: [0, 100] } })
    const surface = w.element.querySelector('svg[tabindex="0"]') as HTMLElement
    const summary = () => parseFloat((w!.element.querySelector('[data-selection-summary]') as HTMLElement).style.top)
    surface.focus()
    await press('+')
    expect(reset().style.top).toBe('8px')
    const at = summary()
    await press('0')
    layout(300, 290)
    await press('+')
    expect(parseFloat(reset().style.top)).toBe(at)
    expect(summary()).toBeGreaterThanOrEqual(at + 26)
    await press('0')
    expect(summary()).toBe(at)
  })

  it('DualAxisComboChart：窄的時候放進繪圖區，不蓋住標題；沒有標題就不用讓', async () => {
    const open = async (extra: Record<string, unknown>) => {
      w?.unmount()
      w = await mountSample('DualAxisComboChart', { autoResize: false, height: 400, margin: { top: 60, right: 60, bottom: 60, left: 60 }, enableBrush: true, ...extra })
      ;(w.element as HTMLElement).focus()
      await press('ArrowRight')
      await press('+')
      return reset().style.top
    }
    expect(await open({ width: 800, title: '月度銷售與利潤率' })).toBe('8px')
    expect(await open({ width: 300, title: '月度銷售與利潤率' })).toBe('64px')
    expect(await open({ width: 300, title: '' })).toBe('8px')
  })
})
