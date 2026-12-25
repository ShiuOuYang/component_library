import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptPageSwitcher from '@/components/library/ui/ChptPageSwitcher.vue'

const PAGES = [
  { path: '/a', title: '良率' },
  { path: '/b', title: '設備' },
]

let w: VueWrapper | null = null
beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  w?.unmount()
  w = null
  document.body.innerHTML = ''
  vi.useRealTimers()
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(ChptPageSwitcher, { props: { pages: PAGES, activePath: '/a', ...props }, attachTo: document.body }))
const trigger = () => w!.find('[data-page-trigger]')
const isOpen = () => trigger().attributes('aria-expanded') === 'true'
const pointer = async (type: string, pointerType: string) => {
  w!.element.dispatchEvent(new PointerEvent(type, { pointerType }))
  await nextTick()
}

describe('ChptPageSwitcher：滑鼠、手指、鍵盤都打得開', () => {
  it('滑鼠移上去打開、移開 0.3 秒後收起；移上去之後按下細長條不會收起來', async () => {
    mountIt()
    expect(isOpen()).toBe(false)
    await pointer('pointerenter', 'mouse')
    expect(isOpen()).toBe(true)
    await trigger().trigger('click')
    expect(isOpen()).toBe(true)
    await pointer('pointerleave', 'mouse')
    vi.advanceTimersByTime(299)
    await nextTick()
    expect(isOpen()).toBe(true)
    vi.advanceTimersByTime(1)
    await nextTick()
    expect(isOpen()).toBe(false)
  })

  it('手指：點一下打開、再點一下收起；點外面也收起', async () => {
    mountIt()
    // 手指按下時瀏覽器也會送 pointerenter：不能在這裡打開，否則接著的 click 又把它收起來
    await pointer('pointerenter', 'touch')
    expect(isOpen()).toBe(false)
    await trigger().trigger('click')
    await pointer('pointerleave', 'touch')
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(isOpen(), '手指離開不會收起').toBe(true)
    await trigger().trigger('click')
    expect(isOpen()).toBe(false)
    await trigger().trigger('click')
    vi.advanceTimersByTime(100)
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }))
    await nextTick()
    expect(isOpen()).toBe(false)
  })

  it('鍵盤：細長條是按鈕、有名稱；Esc 收起並回到細長條；Tab 離開也收起', async () => {
    mountIt()
    expect(trigger().element.tagName).toBe('BUTTON')
    expect(trigger().attributes('aria-label')).toBe('頁面切換')
    await trigger().trigger('click')
    const panel = w!.find(`#${CSS.escape(trigger().attributes('aria-controls')!)}`)
    expect(panel.exists()).toBe(true)
    const options = w!.findAll('.page-option')
    expect(options.map((o) => o.attributes('aria-current'))).toEqual(['page', undefined])
    ;(options[1].element as HTMLElement).focus()
    await options[1].trigger('keydown', { key: 'Escape' })
    expect(isOpen()).toBe(false)
    expect(document.activeElement).toBe(trigger().element)

    await trigger().trigger('click')
    const outside = document.body.appendChild(document.createElement('button'))
    ;(w!.findAll('.page-option')[1].element as HTMLElement).focus()
    outside.focus()
    await nextTick()
    expect(isOpen()).toBe(false)
  })

  it('選了一頁：發出 select，0.2 秒後收起', async () => {
    mountIt()
    await trigger().trigger('click')
    await w!.findAll('.page-option')[1].trigger('click')
    expect(w!.emitted('select')).toEqual([[PAGES[1]]])
    vi.advanceTimersByTime(200)
    await nextTick()
    expect(isOpen()).toBe(false)
  })

  it('底部提示：滑鼠與手指各有一句；自己給的只顯示那一句', async () => {
    mountIt()
    await trigger().trigger('click')
    const hints = w!.findAll('span').filter((s) => /收起/.test(s.text()))
    expect(hints.map((s) => [s.text(), s.classes().join(' ')])).toEqual([
      ['滑鼠移開自動收起', 'no-hover:hidden'],
      ['點其他地方收起', 'hidden no-hover:inline'],
    ])
    await w!.setProps({ footerHint: '選一頁' } as never)
    expect(w!.text()).toContain('選一頁')
    expect(w!.text()).not.toContain('收起')
  })
})
